import SwiftUI

@main
struct LEVELUPApp: App {
    var body: some Scene {
        WindowGroup {
            TabView {
                LevelUpWebView()
                    .ignoresSafeArea(edges: .bottom)
                    .tabItem {
                        Label("Sistema", systemImage: "gamecontroller")
                    }

                AppSelectionView()
                    .tabItem {
                        Label("Bloqueios", systemImage: "lock.shield")
                    }
            }
            .tint(.purple)
        }
    }
}
