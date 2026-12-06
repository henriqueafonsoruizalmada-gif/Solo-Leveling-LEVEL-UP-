import FamilyControls
import SwiftUI

struct AppSelectionView: View {
    @StateObject private var manager = ScreenTimeAccessManager()
    @State private var isPickerPresented = false
    @State private var errorMessage: String?

    var body: some View {
        NavigationStack {
            Form {
                Section("Permissão") {
                    Text(statusDescription)
                    Button("Autorizar Tempo de Uso") {
                        Task {
                            do {
                                try await manager.requestAuthorization()
                                errorMessage = nil
                            } catch {
                                errorMessage = error.localizedDescription
                            }
                        }
                    }
                    .disabled(manager.isAuthorized)
                }
                Section("Aplicativos selecionados") {
                    Button("Escolher aplicativos") { isPickerPresented = true }
                        .disabled(!manager.isAuthorized)
                    Text("\(manager.selection.applicationTokens.count) aplicativo(s) e \(manager.selection.categoryTokens.count) categoria(s) selecionado(s)")
                        .foregroundStyle(.secondary)
                }
                Section("Proteção") {
                    if manager.protectionEnabled {
                        Label("Proteção ativada", systemImage: "lock.fill")
                            .foregroundStyle(.green)
                        if let expiration = manager.rewardExpiration {
                            Text("Recompensa ativa até \(expiration.formatted(date: .omitted, time: .shortened))")
                        }
                        Button("Desativar proteção", role: .destructive) {
                            manager.disableProtection()
                        }
                    } else {
                        Button("Ativar bloqueio dos selecionados") {
                            manager.enableProtection()
                        }
                        .disabled(!manager.isAuthorized || !manager.hasSelection)
                    }
                    Text("A liberação temporária por recompensa só poderá ser acionada após a validação nativa do resgate.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
                if let errorMessage {
                    Section("Aviso") { Text(errorMessage).foregroundStyle(.red) }
                }
            }
            .navigationTitle("LEVEL UP")
            .familyActivityPicker(isPresented: $isPickerPresented, selection: $manager.selection)
            .onAppear { manager.refreshAuthorizationStatus() }
        }
    }

    private var statusDescription: String {
        switch manager.authorizationStatus {
        case .approved: return "Autorização concedida neste dispositivo."
        case .denied: return "A autorização foi recusada. Verifique os ajustes do dispositivo."
        case .notDetermined: return "O LEVEL UP precisa da sua autorização para selecionar aplicativos."
        @unknown default: return "Estado de autorização desconhecido."
        }
    }
}
