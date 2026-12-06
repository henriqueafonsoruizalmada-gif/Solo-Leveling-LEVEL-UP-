import FamilyControls
import SwiftUI

struct AppSelectionView: View {
    @ObservedObject var manager: ScreenTimeAccessManager
    @State private var isPickerPresented = false
    @State private var activeSheet: PinSheet?
    @State private var pinConfigured = TrustedPinStore().isConfigured
    @State private var errorMessage: String?

    private enum PinSheet: String, Identifiable {
        case setup
        case disable
        var id: String { rawValue }
    }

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

                Section("Aplicativos e sites selecionados") {
                    Button("Escolher aplicativos e sites") { isPickerPresented = true }
                        .disabled(!manager.isAuthorized || manager.protectionEnabled)
                    Text("\(manager.selection.applicationTokens.count) aplicativo(s), \(manager.selection.categoryTokens.count) categoria(s) e \(manager.selection.webDomainTokens.count) site(s)")
                        .foregroundStyle(.secondary)
                }

                Section("Chave de confiança") {
                    if pinConfigured {
                        Label("PIN configurado no dispositivo", systemImage: "checkmark.shield.fill")
                            .foregroundStyle(.green)
                        Text("A chave fica protegida no Keychain. A tela de configuração não permite substituí-la.")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    } else {
                        Text("Peça à pessoa de confiança para configurar o PIN com o aparelho em mãos.")
                            .font(.footnote)
                        Button("Configurar PIN com pessoa de confiança") {
                            activeSheet = .setup
                        }
                    }
                }

                Section("Proteção") {
                    if manager.protectionEnabled {
                        Label("Proteção ativada", systemImage: "lock.fill")
                            .foregroundStyle(.green)
                        if let expiration = manager.rewardExpiration, expiration > Date() {
                            Text("Recompensa ativa até \(expiration.formatted(date: .omitted, time: .shortened))")
                        } else {
                            Text("Os itens selecionados permanecem bloqueados até uma recompensa aprovada ou confirmação com a pessoa de confiança.")
                                .font(.footnote)
                                .foregroundStyle(.secondary)
                        }
                        Button("Desativar com PIN de confiança", role: .destructive) {
                            activeSheet = .disable
                        }
                        .disabled(!pinConfigured)
                    } else {
                        Button("Ativar bloqueio dos selecionados") {
                            manager.enableProtection()
                        }
                        .disabled(!manager.isAuthorized || !manager.hasSelection || !pinConfigured || !manager.canPersistNativeState)
                        if !pinConfigured {
                            Text("Configure primeiro o PIN com a pessoa de confiança.")
                                .font(.footnote)
                                .foregroundStyle(.secondary)
                        }
                        if !manager.canPersistNativeState {
                            Text("O App Group do iOS não está disponível. A proteção fica desativada até o grupo ser configurado e provisionado.")
                                .font(.footnote)
                                .foregroundStyle(.red)
                        }
                    }
                    Text("Cada resgate feito nesta versão iOS exige validação nativa dos requisitos e aprovação pelo PIN.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }

                if let errorMessage {
                    Section("Aviso") { Text(errorMessage).foregroundStyle(.red) }
                }
            }
            .navigationTitle("LEVEL UP")
            .familyActivityPicker(isPresented: $isPickerPresented, selection: $manager.selection)
            .sheet(item: $activeSheet) { sheet in
                switch sheet {
                case .setup:
                    TrustedPinSetupView {
                        pinConfigured = true
                    }
                case .disable:
                    NavigationStack {
                        TrustedPinEntryView { pin in
                            do {
                                try manager.disableProtection(usingTrustedPIN: pin)
                                errorMessage = nil
                                activeSheet = nil
                            } catch {
                                errorMessage = error.localizedDescription
                            }
                        }
                        .navigationTitle("Confirmar desativação")
                        .navigationBarTitleDisplayMode(.inline)
                        .toolbar {
                            ToolbarItem(placement: .cancellationAction) {
                                Button("Cancelar") { activeSheet = nil }
                            }
                        }
                    }
                }
            }
            .onAppear {
                manager.refreshAuthorizationStatus()
                manager.refreshProtectionState()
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