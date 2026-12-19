import SwiftUI

/// Setup is performed once by the trusted person while they are holding the device.
struct TrustedPinSetupView: View {
    let onComplete: () -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var firstEntry = ""
    @State private var confirmation = ""
    @State private var message: String?
    @State private var isSaving = false

    private let store = TrustedPinStore()

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Text("Peça à pessoa de confiança para definir um PIN de quatro dígitos. Ela deve manter o aparelho consigo durante a configuração.")
                        .font(.subheadline)
                    SecureField("Novo PIN", text: $firstEntry)
                        .keyboardType(.numberPad)
                        .onChange(of: firstEntry) { value in
                            firstEntry = String(value.filter { $0.isASCII && $0.isNumber }.prefix(4))
                        }
                    SecureField("Confirme o PIN", text: $confirmation)
                        .keyboardType(.numberPad)
                        .onChange(of: confirmation) { value in
                            confirmation = String(value.filter { $0.isASCII && $0.isNumber }.prefix(4))
                        }
                } header: {
                    Text("Chave de confiança")
                } footer: {
                    Text("Os dígitos ficam ocultos. O PIN é guardado no Keychain e não é enviado ao PWA.")
                }

                if let message {
                    Section { Text(message).foregroundStyle(.red) }
                }

                Section {
                    Button(isSaving ? "Salvando…" : "Configurar PIN") {
                        save()
                    }
                    .disabled(firstEntry.count != 4 || confirmation.count != 4 || isSaving)
                }
            }
            .navigationTitle("Configurar chave")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Fechar") { dismiss() }
                }
            }
        }
    }

    private func save() {
        guard firstEntry == confirmation else {
            message = "Os PINs não coincidem."
            return
        }
        guard !store.isConfigured else {
            message = "Já existe uma chave configurada. A alteração deve ser feita por um fluxo próprio e protegido."
            return
        }

        isSaving = true
        do {
            try store.configure(pin: firstEntry)
            firstEntry = ""
            confirmation = ""
            message = nil
            onComplete()
            dismiss()
        } catch {
            message = "Não foi possível salvar a chave. Tente novamente."
        }
        isSaving = false
    }
}

/// Reusable masked entry component for future reward redemption validation.
/// It reports only whether the candidate is valid; it never exposes the stored PIN.
struct TrustedPinEntryView: View {
    let onVerified: () -> Void

    @State private var candidate = ""
    @State private var message: String?
    @State private var isChecking = false
    private let store = TrustedPinStore()

    var body: some View {
        VStack(spacing: 16) {
            Text("Digite a chave de acesso")
                .font(.headline)
            SecureField("••••", text: $candidate)
                .keyboardType(.numberPad)
                .textContentType(.oneTimeCode)
                .multilineTextAlignment(.center)
                .font(.title2.monospaced())
                .onChange(of: candidate) { value in
                    candidate = String(value.filter { $0.isASCII && $0.isNumber }.prefix(4))
                    if candidate.count == 4 { verify() }
                }
                .frame(maxWidth: 180)
            if let message {
                Text(message)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
            }
        }
        .padding()
    }

    private func verify() {
        guard !isChecking, candidate.count == 4 else { return }
        isChecking = true
        defer { isChecking = false }
        do {
            if try store.verify(pin: candidate) {
                candidate = ""
                message = nil
                onVerified()
            } else {
                candidate = ""
                message = "Chave incorreta."
            }
        } catch TrustedPinStore.PinError.temporarilyLocked {
            candidate = ""
            message = "Muitas tentativas. Aguarde 15 minutos."
        } catch {
            candidate = ""
            message = "Não foi possível validar a chave."
        }
    }
}
