import Foundation
import DeviceActivity
import FamilyControls
import ManagedSettings

final class LevelUpDeviceActivityMonitor: DeviceActivityMonitor {
    private let store = ManagedSettingsStore(named: LevelUpScreenTime.storeName)
    private let defaults = UserDefaults(suiteName: LevelUpScreenTime.appGroup)

    override func intervalDidEnd(for activity: DeviceActivityName) {
        super.intervalDidEnd(for: activity)
        guard activity == LevelUpScreenTime.activityName else { return }
        let enabled = defaults?.bool(forKey: LevelUpScreenTime.protectionKey) ?? false
        guard enabled,
              let data = defaults?.data(forKey: LevelUpScreenTime.selectionKey),
              let selection = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) else {
            return
        }
        store.shield.applications = selection.applicationTokens
        store.shield.applicationCategories = selection.categoryTokens.isEmpty
            ? nil
            : .specific(selection.categoryTokens)
        store.shield.webDomains = selection.webDomainTokens.isEmpty
            ? nil
            : selection.webDomainTokens
        defaults?.removeObject(forKey: LevelUpScreenTime.expirationKey)
    }
}
