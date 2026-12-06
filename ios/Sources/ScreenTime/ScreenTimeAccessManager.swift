import DeviceActivity
import FamilyControls
import ManagedSettings
import SwiftUI

@MainActor
final class ScreenTimeAccessManager: ObservableObject {
    @Published private(set) var authorizationStatus: AuthorizationStatus =
        AuthorizationCenter.shared.authorizationStatus
    @Published var selection = FamilyActivitySelection() {
        didSet { persistSelection() }
    }
    @Published private(set) var protectionEnabled = false
    @Published private(set) var rewardExpiration: Date?

    private let settingsStore = ManagedSettingsStore(named: LevelUpScreenTime.storeName)
    private let activityCenter = DeviceActivityCenter()
    private let sharedDefaults = UserDefaults(suiteName: LevelUpScreenTime.appGroup)

    init() {
        restoreSelection()
        restoreProtectionFlag()
        rewardExpiration = sharedDefaults?.object(forKey: LevelUpScreenTime.expirationKey) as? Date
        refreshAuthorizationStatus()
        reconcileProtectionState()
    }

    var isAuthorized: Bool { authorizationStatus == .approved }
    var canPersistNativeState: Bool { sharedDefaults != nil }
    var hasSelection: Bool {
        !selection.applicationTokens.isEmpty || !selection.categoryTokens.isEmpty || !selection.webDomainTokens.isEmpty
    }
    var hasActiveReward: Bool {
        let storedExpiration = sharedDefaults?.object(forKey: LevelUpScreenTime.expirationKey) as? Date ?? rewardExpiration
        return (storedExpiration ?? .distantPast) > Date()
    }

    func refreshProtectionState() {
        restoreProtectionFlag()
        rewardExpiration = sharedDefaults?.object(forKey: LevelUpScreenTime.expirationKey) as? Date
        reconcileProtectionState()
    }

    private func restoreProtectionFlag() {
        guard let sharedDefaults else {
            protectionEnabled = false
            return
        }

        if let storedValue = sharedDefaults.object(forKey: LevelUpScreenTime.protectionKey) as? Bool {
            protectionEnabled = storedValue
            sharedDefaults.set(true, forKey: LevelUpScreenTime.protectionInitializedKey)
        } else if sharedDefaults.bool(forKey: LevelUpScreenTime.protectionInitializedKey) {
            // A previously initialized protection flag disappeared. Treat that as
            // state loss, not as a trusted request to unlock the selected apps.
            protectionEnabled = true
        } else {
            // First launch: persist an explicit disabled state so a missing key
            // can be distinguished from later corruption or interrupted writes.
            protectionEnabled = false
            sharedDefaults.set(false, forKey: LevelUpScreenTime.protectionKey)
            sharedDefaults.set(true, forKey: LevelUpScreenTime.protectionInitializedKey)
        }
    }

    func requestAuthorization() async throws {
        try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
        refreshAuthorizationStatus()
    }

    func refreshAuthorizationStatus() {
        authorizationStatus = AuthorizationCenter.shared.authorizationStatus
    }

    func enableProtection() {
        guard isAuthorized, hasSelection, TrustedPinStore().isConfigured, canPersistNativeState else { return }
        protectionEnabled = true
        sharedDefaults?.set(true, forKey: LevelUpScreenTime.protectionInitializedKey)
        sharedDefaults?.set(true, forKey: LevelUpScreenTime.protectionKey)
        applyShields()
    }

    func disableProtection(usingTrustedPIN pin: String) throws {
        guard try TrustedPinStore().verify(pin: pin) else {
            throw ScreenTimeError.invalidTrustedPIN
        }
        archiveActiveRedemptionRecord()
        protectionEnabled = false
        sharedDefaults?.set(true, forKey: LevelUpScreenTime.protectionInitializedKey)
        sharedDefaults?.set(false, forKey: LevelUpScreenTime.protectionKey)
        activityCenter.stopMonitoring([LevelUpScreenTime.activityName])
        clearShields()
        rewardExpiration = nil
        sharedDefaults?.removeObject(forKey: LevelUpScreenTime.expirationKey)
        sharedDefaults?.removeObject(forKey: LevelUpScreenTime.activeRedemptionKey)
    }

    func beginValidatedRewardPeriod(minutes: Int, redemptionRecord: [String: Any], trustedPIN: String) throws -> Date {
        guard try TrustedPinStore().verify(pin: trustedPIN) else {
            throw ScreenTimeError.invalidTrustedPIN
        }
        guard protectionEnabled, isAuthorized, hasSelection, canPersistNativeState,
              TrustedPinStore().isConfigured, !hasActiveReward,
              minutes >= 15, minutes <= 1439 else {
            throw ScreenTimeError.invalidRewardPeriod
        }

        let now = Date()
        let expiration = now.addingTimeInterval(TimeInterval(minutes * 60))
        let calendar = Calendar.current
        let start = calendar.dateComponents([.year, .month, .day, .hour, .minute, .second], from: now)
        let end = calendar.dateComponents([.year, .month, .day, .hour, .minute, .second], from: expiration)
        let schedule = DeviceActivitySchedule(intervalStart: start, intervalEnd: end, repeats: false)

        // Start the expiry monitor before publishing the reward or lifting shields.
        // If monitoring fails, the protected state remains unchanged.
        try activityCenter.startMonitoring(LevelUpScreenTime.activityName, during: schedule)
        // Write the redemption details first; the expiration is the commit marker.
        // If the process stops before expiration is saved, shields remain active.
        sharedDefaults?.set(redemptionRecord, forKey: LevelUpScreenTime.activeRedemptionKey)
        sharedDefaults?.set(expiration, forKey: LevelUpScreenTime.expirationKey)
        rewardExpiration = expiration

        // The persisted expiration is the commit point. On relaunch, reconciliation
        // will finish this unlock if the process is interrupted before this line.
        clearShields()
        return expiration
    }

    func activeRedemptionRecord() -> [String: Any]? {
        sharedDefaults?.dictionary(forKey: LevelUpScreenTime.activeRedemptionKey)
    }

    func nativeRedemptionHistoryRecords() -> [[String: Any]] {
        sharedDefaults?.array(forKey: LevelUpScreenTime.nativeRedemptionHistoryKey) as? [[String: Any]] ?? []
    }

    private func archiveActiveRedemptionRecord() {
        guard let record = activeRedemptionRecord(),
              let id = record["id"] as? String else { return }
        var history = nativeRedemptionHistoryRecords()
        guard !history.contains(where: { ($0["id"] as? String) == id }) else { return }
        history.append(record)
        sharedDefaults?.set(history, forKey: LevelUpScreenTime.nativeRedemptionHistoryKey)
    }

    private func persistSelection() {
        guard let data = try? JSONEncoder().encode(selection) else { return }
        sharedDefaults?.set(data, forKey: LevelUpScreenTime.selectionKey)
    }

    private func restoreSelection() {
        guard let data = sharedDefaults?.data(forKey: LevelUpScreenTime.selectionKey),
              let saved = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) else { return }
        selection = saved
    }

    private func applyShields() {
        guard hasSelection else {
            // Fail closed if the saved FamilyActivitySelection is missing or corrupt.
            // The trusted PIN remains the only in-app path to disable protection.
            settingsStore.shield.applications = nil
            settingsStore.shield.applicationCategories = .all(except: [])
            settingsStore.shield.webDomains = nil
            settingsStore.shield.webDomainCategories = .all(except: [])
            return
        }
        settingsStore.shield.applications = selection.applicationTokens.isEmpty
            ? nil : selection.applicationTokens
        settingsStore.shield.applicationCategories = selection.categoryTokens.isEmpty
            ? nil : .specific(selection.categoryTokens)
        settingsStore.shield.webDomains = selection.webDomainTokens.isEmpty
            ? nil : selection.webDomainTokens
        settingsStore.shield.webDomainCategories = nil
    }

    private func clearShields() {
        settingsStore.shield.applications = nil
        settingsStore.shield.applicationCategories = nil
        settingsStore.shield.webDomains = nil
        settingsStore.shield.webDomainCategories = nil
    }

    private func reconcileProtectionState() {
        // Without the shared App Group state, do not infer that protection was
        // intentionally disabled; preserving existing shields is the safe fallback.
        guard let sharedDefaults else { return }

        guard protectionEnabled else {
            // Recover an interrupted trusted disable: never leave stale shields behind
            // after the persisted protection flag has been turned off.
            activityCenter.stopMonitoring([LevelUpScreenTime.activityName])
            clearShields()
            rewardExpiration = nil
            sharedDefaults.removeObject(forKey: LevelUpScreenTime.expirationKey)
            sharedDefaults.removeObject(forKey: LevelUpScreenTime.activeRedemptionKey)
            return
        }

        if let expiration = rewardExpiration, expiration <= Date() {
            archiveActiveRedemptionRecord()
            rewardExpiration = nil
            sharedDefaults.removeObject(forKey: LevelUpScreenTime.expirationKey)
            sharedDefaults.removeObject(forKey: LevelUpScreenTime.activeRedemptionKey)
            applyShields()
        } else if let expiration = rewardExpiration, expiration > Date() {
            // Recover an interrupted unlock: a future expiration means the monitor
            // was started and the reward was persisted before shields were removed.
            clearShields()
        } else {
            applyShields()
        }
    }
}

enum ScreenTimeError: LocalizedError {
    case invalidRewardPeriod
    case invalidTrustedPIN

    var errorDescription: String? {
        switch self {
        case .invalidTrustedPIN:
            return "A chave de confiança não foi validada."
        case .invalidRewardPeriod:
            return "Não foi possível iniciar este período de recompensa. Verifique a proteção, a autorização e a duração (15 a 1439 minutos)."
        }
    }
}