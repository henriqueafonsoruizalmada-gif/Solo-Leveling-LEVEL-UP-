import FamilyControls
import SwiftUI

struct AppSelectionView: View {
    @StateObject private var manager = ScreenTimeAccessManager()
    @State private var isPickerPresented = false
    @State private var isPinSetupPresented = false
    @State private var isPinDisablePresented = false
    @State private var pinConfigured = TrustedPinStore().isConfigured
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
                        .disabled(!manager.isAuthorized || manager.protectionEnabled)
                    Text("\(manager.selection.applicationTokens.count) aplicativo(s), \(manager.selection.categoryTokens.count) categoria(s) e \(manager.selection.webDomainTokens.count) site(s) selecionado(s)")
                        .foregroundStyle(.secondary)
                }
                Section("Chave de confiança") {
                    if pinConfigured {
                        Label("PIN configurado no dispositivo", systemImage: "checkmark.shield.fill")
                            .foregroundStyle(.green)
                        Text("A chave fica protegida no Keychain. Para alterar futuramente, será necessário um fluxo de recuperação autorizado.")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    } else {
                        Text("Peça à pessoa de confiança para configurar o PIN de quatro dígitos com o aparelho em mãos. Ele será exigido para desativar a proteção.")
                            .font(.footnote)
                        Button("Configurar PIN com pessoa de confiança") {
                            isPinSetupPresented = true
                        }
                    }
                }
                Section("Proteção") {
                    if manager.protectionEnabled {
                        Label("Proteção ativada", systemImage: "lock.fill")
                            .foregroundStyle(.green)
                        if let expiration = manager.rewardExpiration {
                            Text("Recompensa ativa até \(expiration.formatted(date: .omitted, time: .shortened))")
                        } else {
                            Text("Os aplicativos selecionados permanecem bloqueados até uma liberação válida ou confirmação com a pessoa de confiança.")
                                .font(.footnote)
                                .foregroundStyle(.secondary)
                        }
                        Button("Desativar com PIN de confiança", role: .destructive) {
                            isPinDisablePresented = true
                        }
                        .disabled(!pinConfigured)
                    } else {
                        Button("Ativar bloqueio dos selecionados") {
                            manager.enableProtection()
                        }
                        .disabled(!manager.isAuthorized || !manager.hasSelection || !pinConfigured)
                        if !pinConfigured {
                            Text("Configure primeiro o PIN com a pessoa de confiança.")
                                .font(.footnote)
                                .foregroundStyle(.secondary)
                        }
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
            .sheet(isPresented: $isPinSetupPresented, onDismiss: {
                pinConfigured = TrustedPinStore().isConfigured
            }) {
                TrustedPinSetupView {
                    pinConfigured = true
                }
            }
            .sheet(isPresented: $isPinDisablePresented) {
                NavigationStack {
                    TrustedPinEntryView {
                        manager.disableProtection()
                        isPinDisablePresented = false
                    }
                    .navigationTitle("Confirmar desativação")
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) {
                            Button("Cancelar") { isPinDisablePresented = false }
                        }
                    }
                }
            }
            .onAppear {
                manager.refreshAuthorizationStatus()
                pinConfigured = TrustedPinStore().isConfigured
            }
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
