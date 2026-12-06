import DeviceActivity
import FamilyControls
import Foundation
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

        store.shield.applications = selection.applicationTokens.isEmpty
            ? nil : selection.applicationTokens
        store.shield.applicationCategories = selection.categoryTokens.isEmpty
            ? nil : .specific(selection.categoryTokens)
        store.shield.webDomains = selection.webDomainTokens.isEmpty
            ? nil : selection.webDomainTokens

        if let active = defaults?.dictionary(forKey: LevelUpScreenTime.activeRedemptionKey),
           let id = active["id"] as? String {
            var history = defaults?.array(forKey: LevelUpScreenTime.nativeRedemptionHistoryKey) as? [[String: Any]] ?? []
            if !history.contains(where: { ($0["id"] as? String) == id }) {
                history.append(active)
                defaults?.set(history, forKey: LevelUpScreenTime.nativeRedemptionHistoryKey)
            }
        }
        defaults?.removeObject(forKey: LevelUpScreenTime.expirationKey)
        defaults?.removeObject(forKey: LevelUpScreenTime.activeRedemptionKey)
    }
}