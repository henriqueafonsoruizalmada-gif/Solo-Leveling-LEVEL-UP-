import SwiftUI

@MainActor
@main
struct LEVELUPApp: App {
    @StateObject private var screenTimeManager: ScreenTimeAccessManager
    @StateObject private var approvalModel: NativeRewardApprovalModel

    init() {
        let manager = ScreenTimeAccessManager()
        _screenTimeManager = StateObject(wrappedValue: manager)
        _approvalModel = StateObject(wrappedValue: NativeRewardApprovalModel(manager: manager))
    }

    var body: some Scene {
        WindowGroup {
            TabView {
                LevelUpWebView(approvalModel: approvalModel)
                    .ignoresSafeArea(edges: .bottom)
                    .tabItem {
                        Label("Sistema", systemImage: "gamecontroller")
                    }

                AppSelectionView(manager: screenTimeManager)
                    .tabItem {
                        Label("Bloqueios", systemImage: "lock.shield")
                    }
            }
            .tint(.purple)
            .sheet(item: $approvalModel.pendingRequest) { request in
                NativeRewardApprovalView(model: approvalModel, request: request)
            }
        }
    }
}