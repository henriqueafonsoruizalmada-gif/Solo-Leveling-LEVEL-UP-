import Foundation
import Security

/// Stores the trusted person's four-digit reward PIN and failed-attempt state in Keychain.
/// The PIN is never written to UserDefaults, the PWA, logs, or JavaScript.
final class TrustedPinStore {
    private let service = "app.levelup.ios.trusted-pin"
    private let account = "reward-access"
    private let attemptsAccount = "reward-access-attempts"
    private let maximumAttempts = 5
    private let lockoutDuration: TimeInterval = 15 * 60

    enum PinError: Error {
        case invalidFormat
        case keychain(OSStatus)
        case notConfigured
        case temporarilyLocked
    }

    private struct AttemptState: Codable {
        var failures: Int
        var lockedUntil: Date?
    }

    var isConfigured: Bool {
        do {
            _ = try readItem(account: account)
            return true
        } catch PinError.notConfigured {
            return false
        } catch {
            return false
        }
    }

    /// Called once during setup while the trusted person holds the device.
    /// The PIN is added, never updated, so setup cannot silently replace a key.
    func configure(pin: String) throws {
        guard pin.utf8.count == 4,
              pin.utf8.allSatisfy({ $0 >= 48 && $0 <= 57 }) else {
            throw PinError.invalidFormat
        }

        // Only an explicit "item not found" permits first-time setup.
        do {
            _ = try readItem(account: account)
            throw PinError.invalidFormat
        } catch PinError.notConfigured {
            // Expected for first-time setup.
        }

        // Persist attempt state first; the PIN is the final setup write.
        try writeAttemptState(AttemptState(failures: 0, lockedUntil: nil))
        try addItem(Data(pin.utf8), account: account)
    }

    /// Verifies without returning or displaying the stored PIN.
    /// Five consecutive failures trigger a 15-minute lockout.
    func verify(pin candidate: String) throws -> Bool {
        guard candidate.utf8.count == 4,
              candidate.utf8.allSatisfy({ $0 >= 48 && $0 <= 57 }) else {
            return false
        }

        var state = try readAttemptState()
        if let lockedUntil = state.lockedUntil, lockedUntil > Date() {
            throw PinError.temporarilyLocked
        }
        if let lockedUntil = state.lockedUntil, lockedUntil <= Date() {
            state = AttemptState(failures: 0, lockedUntil: nil)
        }

        let stored = try readItem(account: account)
        let supplied = Data(candidate.utf8)
        guard stored.count == supplied.count else {
            try registerFailure(state: &state)
            return false
        }

        var difference: UInt8 = 0
        for index in 0..<stored.count {
            difference |= stored[index] ^ supplied[index]
        }

        if difference == 0 {
            try writeAttemptState(AttemptState(failures: 0, lockedUntil: nil))
            return true
        }

        try registerFailure(state: &state)
        return false
    }

    private func registerFailure(state: inout AttemptState) throws {
        state.failures += 1
        if state.failures >= maximumAttempts {
            state.lockedUntil = Date().addingTimeInterval(lockoutDuration)
        }
        try writeAttemptState(state)
    }

    private func readAttemptState() throws -> AttemptState {
        do {
            let data = try readItem(account: attemptsAccount)
            do {
                return try JSONDecoder().decode(AttemptState.self, from: data)
            } catch {
                throw PinError.keychain(errSecDecode)
            }
        } catch PinError.notConfigured {
            return AttemptState(failures: 0, lockedUntil: nil)
        }
    }

    private func writeAttemptState(_ state: AttemptState) throws {
        let data = try JSONEncoder().encode(state)
        try writeOrUpdateItem(data, account: attemptsAccount)
    }

    private func readItem(account itemAccount: String) throws -> Data {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: itemAccount,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]
        var result: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        guard status != errSecItemNotFound else { throw PinError.notConfigured }
        guard status == errSecSuccess, let data = result as? Data else {
            throw PinError.keychain(status)
        }
        return data
    }

    private func addItem(_ data: Data, account itemAccount: String) throws {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: itemAccount,
            kSecValueData as String: data,
            kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        ]
        let status = SecItemAdd(query as CFDictionary, nil)
        guard status == errSecSuccess else { throw PinError.keychain(status) }
    }

    private func writeOrUpdateItem(_ data: Data, account itemAccount: String) throws {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: itemAccount
        ]
        let update = SecItemUpdate(query as CFDictionary, [kSecValueData as String: data] as CFDictionary)
        if update == errSecItemNotFound {
            var add = query
            add[kSecValueData as String] = data
            add[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
            let status = SecItemAdd(add as CFDictionary, nil)
            guard status == errSecSuccess else { throw PinError.keychain(status) }
        } else if update != errSecSuccess {
            throw PinError.keychain(update)
        }
    }
}
