import DeviceActivity
import ManagedSettings

enum LevelUpScreenTime {
    static let appGroup = "group.app.levelup.ios"
    static let activityName = DeviceActivityName("levelup.reward.unlock")
    static let storeName = ManagedSettingsStore.Name("levelup.protection")
    static let selectionKey = "screen-time-selection-v1"
    static let protectionKey = "screen-time-protection-enabled-v1"
    static let protectionInitializedKey = "screen-time-protection-initialized-v1"
    static let expirationKey = "screen-time-reward-expiration-v1"
    static let activeRedemptionKey = "screen-time-active-redemption-v1"
    static let nativeRedemptionHistoryKey = "screen-time-redemption-history-v1"
}