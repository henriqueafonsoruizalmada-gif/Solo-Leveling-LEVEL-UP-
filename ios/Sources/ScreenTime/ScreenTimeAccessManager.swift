import DeviceActivity
import FamilyControls
import ManagedSettings
import SwiftUI

/// Shared identifiers used by the app and its DeviceActivity extension.
enum LevelUpScreenTime {
    static let appGroup = "group.app.levelup.ios"
    static let activityName = DeviceActivityName("levelup.reward.unlock")
    static let storeName = ManagedSettingsStore.Name("levelup.protection")
    static let selectionKey = "screen-time-selection-v1"
    static let protectionKey = "screen-time-protection-enabled-v1"
    static let expirationKey = "screen-time-reward-expiration-v1"
}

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

    func requestAuthorization() async throws {
        try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
        refreshAuthorizationStatus()
    }

    func refreshAuthorizationStatus() {
        authorizationStatus = AuthorizationCenter.shared.authorizationStatus
    }

    /// Enables shields only for the apps/categories the user selected.
    func enableProtection() {
        guard isAuthorized, hasSelection else { return }
        protectionEnabled = true
        sharedDefaults?.set(true, forKey: LevelUpScreenTime.protectionKey)
        applyShields()
    }

    /// Manual opt-out. This does not erase the saved selection.
    func disableProtection() {
        protectionEnabled = false
        sharedDefaults?.set(false, forKey: LevelUpScreenTime.protectionKey)
        settingsStore.shield.applications = nil
        settingsStore.shield.applicationCategories = nil
        stopRewardMonitoring()
        rewardExpiration = nil
        sharedDefaults?.removeObject(forKey: LevelUpScreenTime.expirationKey)
    }

    /// Called only after the native reward validator has accepted a redemption.
    /// The caller must never expose this operation directly to webpage JavaScript.
    func beginValidatedRewardPeriod(minutes: Int) throws {
        guard protectionEnabled, isAuthorized, minutes > 0, minutes <= 10080 else {
            throw ScreenTimeError.invalidRewardPeriod
        }
        let expiration = Date().addingTimeInterval(TimeInterval(minutes * 60))
        let calendar = Calendar.current
        let start = calendar.dateComponents([.year, .month, .day, .hour, .minute, .second], from: Date())
        let end = calendar.dateComponents([.year, .month, .day, .hour, .minute, .second], from: expiration)
        let schedule = DeviceActivitySchedule(
            intervalStart: start,
            intervalEnd: end,
            repeats: false
        )

        try activityCenter.startMonitoring(LevelUpScreenTime.activityName, during: schedule)
        rewardExpiration = expiration
        sharedDefaults?.set(expiration, forKey: LevelUpScreenTime.expirationKey)
        settingsStore.shield.applications = nil
        settingsStore.shield.applicationCategories = nil
    }

    var hasSelection: Bool {
        !selection.applicationTokens.isEmpty || !selection.categoryTokens.isEmpty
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
    }

    /// Reconciles persisted state whenever the host app launches or returns.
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

    private func stopRewardMonitoring() {
        activityCenter.stopMonitoring([LevelUpScreenTime.activityName])
    }
}

enum ScreenTimeError: LocalizedError {
    case invalidRewardPeriod

    var errorDescription: String? {
        "Não foi possível iniciar este período de recompensa. Verifique a duração e a proteção."
    }
}
