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
        protectionEnabled = sharedDefaults?.bool(forKey: LevelUpScreenTime.protectionKey) ?? false
        rewardExpiration = sharedDefaults?.object(forKey: LevelUpScreenTime.expirationKey) as? Date
        refreshAuthorizationStatus()
        reconcileProtectionState()
    }

    var isAuthorized: Bool { authorizationStatus == .approved }
    var hasSelection: Bool {
        !selection.applicationTokens.isEmpty || !selection.categoryTokens.isEmpty || !selection.webDomainTokens.isEmpty
    }

    func requestAuthorization() async throws {
        try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
        refreshAuthorizationStatus()
    }

    func refreshAuthorizationStatus() {
        authorizationStatus = AuthorizationCenter.shared.authorizationStatus
    }

    func enableProtection() {
        guard isAuthorized, hasSelection else { return }
        protectionEnabled = true
        sharedDefaults?.set(true, forKey: LevelUpScreenTime.protectionKey)
        applyShields()
    }

    func disableProtection() {
        protectionEnabled = false
        sharedDefaults?.set(false, forKey: LevelUpScreenTime.protectionKey)
        settingsStore.shield.applications = nil
        settingsStore.shield.applicationCategories = nil
        settingsStore.shield.webDomains = nil
        activityCenter.stopMonitoring([LevelUpScreenTime.activityName])
        rewardExpiration = nil
        sharedDefaults?.removeObject(forKey: LevelUpScreenTime.expirationKey)
    }

    /// Internal native API. Call only after native validation of XP and redemption.
    func beginValidatedRewardPeriod(minutes: Int) throws {
        guard protectionEnabled, isAuthorized, minutes > 0, minutes <= 10080 else {
            throw ScreenTimeError.invalidRewardPeriod
        }
        let expiration = Date().addingTimeInterval(TimeInterval(minutes * 60))
        let calendar = Calendar.current
        let start = calendar.dateComponents([.year, .month, .day, .hour, .minute, .second], from: Date())
        let end = calendar.dateComponents([.year, .month, .day, .hour, .minute, .second], from: expiration)
        let schedule = DeviceActivitySchedule(intervalStart: start, intervalEnd: end, repeats: false)
        try activityCenter.startMonitoring(LevelUpScreenTime.activityName, during: schedule)
        rewardExpiration = expiration
        sharedDefaults?.set(expiration, forKey: LevelUpScreenTime.expirationKey)
        settingsStore.shield.applications = nil
        settingsStore.shield.applicationCategories = nil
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
        guard hasSelection else { return }
        settingsStore.shield.applications = selection.applicationTokens
        settingsStore.shield.applicationCategories = selection.categoryTokens.isEmpty
            ? nil
            : .specific(selection.categoryTokens)
        settingsStore.shield.webDomains = selection.webDomainTokens.isEmpty
            ? nil
            : selection.webDomainTokens
    }

    private func reconcileProtectionState() {
        guard protectionEnabled else { return }
        if let expiration = rewardExpiration, expiration <= Date() {
            rewardExpiration = nil
            sharedDefaults?.removeObject(forKey: LevelUpScreenTime.expirationKey)
            applyShields()
        } else if rewardExpiration == nil {
            applyShields()
        }
    }
}

enum ScreenTimeError: LocalizedError {
    case invalidRewardPeriod
    var errorDescription: String? {
        "Não foi possível iniciar este período de recompensa. Verifique a duração e a proteção."
    }
}
