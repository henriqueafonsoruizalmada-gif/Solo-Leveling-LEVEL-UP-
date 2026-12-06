import FamilyControls
import ManagedSettings
import SwiftUI

/// Native Screen Time boundary for LEVEL UP.
///
/// This type is only a foundation. The app must obtain the required Apple
/// entitlements and user authorization before it can shield selected apps.
@MainActor
final class ScreenTimeAccessManager: ObservableObject {
    @Published private(set) var authorizationStatus: AuthorizationStatus =
        AuthorizationCenter.shared.authorizationStatus

    @Published var selection = FamilyActivitySelection()

    private let settingsStore = ManagedSettingsStore()

    var isAuthorized: Bool {
        authorizationStatus == .approved
    }

    func requestAuthorization() async throws {
        try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
        authorizationStatus = AuthorizationCenter.shared.authorizationStatus
    }

    /// Applies shields to the apps explicitly selected by the user.
    /// Call only after a valid reward has been redeemed by the native app.
    func enableShielding() {
        guard isAuthorized else { return }
        settingsStore.shield.applications = selection.applicationTokens
        settingsStore.shield.applicationCategories = .specific(selection.categoryTokens)
    }

    /// Removes shields when a reward period expires or the user disables the feature.
    func disableShielding() {
        settingsStore.shield.applications = nil
        settingsStore.shield.applicationCategories = nil
    }

    func refreshAuthorizationStatus() {
        authorizationStatus = AuthorizationCenter.shared.authorizationStatus
    }
}
