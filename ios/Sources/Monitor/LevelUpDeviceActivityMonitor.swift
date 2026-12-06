import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings

final class LevelUpDeviceActivityMonitor: DeviceActivityMonitor {
    private let store = ManagedSettingsStore(named: LevelUpScreenTime.storeName)
    private let defaults = UserDefaults(suiteName: LevelUpScreenTime.appGroup)

    private func applyFailClosedShields() {
        store.shield.applications = nil
        store.shield.applicationCategories = .all(except: [])
        store.shield.webDomains = nil
        store.shield.webDomainCategories = .all(except: [])
    }

    override func intervalDidEnd(for activity: DeviceActivityName) {
        super.intervalDidEnd(for: activity)
        guard activity == LevelUpScreenTime.activityName else { return }

        guard let defaults else {
            // If the App Group cannot be read, fail closed rather than leave
            // entertainment apps unshielded after a reward interval ends.
            applyFailClosedShields()
            return
        }

        guard let protectionEnabled = defaults.object(forKey: LevelUpScreenTime.protectionKey) as? Bool else {
            // A missing flag is not proof of trusted deactivation.
            applyFailClosedShields()
            return
        }

        guard protectionEnabled else {
            store.shield.applications = nil
            store.shield.applicationCategories = nil
            store.shield.webDomains = nil
            store.shield.webDomainCategories = nil
            return
        }

        if let data = defaults.data(forKey: LevelUpScreenTime.selectionKey),
           let selection = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) {
            store.shield.applications = selection.applicationTokens.isEmpty
                ? nil : selection.applicationTokens
            store.shield.applicationCategories = selection.categoryTokens.isEmpty
                ? nil : .specific(selection.categoryTokens)
            store.shield.webDomains = selection.webDomainTokens.isEmpty
                ? nil : selection.webDomainTokens
            store.shield.webDomainCategories = nil
        } else {
            applyFailClosedShields()
        }

        if let active = defaults.dictionary(forKey: LevelUpScreenTime.activeRedemptionKey),
           let id = active["id"] as? String {
            var history = defaults.array(forKey: LevelUpScreenTime.nativeRedemptionHistoryKey) as? [[String: Any]] ?? []
            if !history.contains(where: { ($0["id"] as? String) == id }) {
                history.append(active)
                defaults.set(history, forKey: LevelUpScreenTime.nativeRedemptionHistoryKey)
            }
        }
        defaults.removeObject(forKey: LevelUpScreenTime.expirationKey)
        defaults.removeObject(forKey: LevelUpScreenTime.activeRedemptionKey)
    }
}