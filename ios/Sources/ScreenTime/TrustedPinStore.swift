import Foundation
import Security

/// Stores the trusted person's four-digit reward PIN in the iOS Keychain.
/// The PIN is never written to UserDefaults, the PWA, logs, or JavaScript.
final class TrustedPinStore {
    private let service = "app.levelup.ios.trusted-pin"
    private let account = "reward-access"

    enum PinError: Error {
        case invalidFormat
        case keychain(OSStatus)
        case notConfigured
    }

    var isConfigured: Bool {
        (try? readPin()) != nil
    }

    /// Called during setup by the trusted person, not from the PWA.
    func configure(pin: String) throws {
        guard pin.count == 4, pin.allSatisfy({ $0.isASCII && $0.isNumber }) else {
            throw PinError.invalidFormat
        }

        let data = Data(pin.utf8)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]
        let updateAttributes: [String: Any] = [
            kSecValueData as String: data
        ]

        let updateStatus = SecItemUpdate(query as CFDictionary, updateAttributes as CFDictionary)
        if updateStatus == errSecItemNotFound {
            var addQuery = query
            addQuery[kSecValueData as String] = data
            addQuery[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
            let addStatus = SecItemAdd(addQuery as CFDictionary, nil)
            guard addStatus == errSecSuccess else { throw PinError.keychain(addStatus) }
        } else if updateStatus != errSecSuccess {
            throw PinError.keychain(updateStatus)
        }
    }

    /// Verifies a candidate without returning or displaying the stored PIN.
    func verify(pin candidate: String) throws -> Bool {
        guard candidate.count == 4, candidate.allSatisfy({ $0.isASCII && $0.isNumber }) else {
            return false
        }
        let stored = try readPin()
        let supplied = Data(candidate.utf8)
        guard stored.count == supplied.count else { return false }

        // Compare all bytes instead of returning on the first mismatch.
        var difference: UInt8 = 0
        for index in 0..<stored.count {
            difference |= stored[index] ^ supplied[index]
        }
        return difference == 0
    }

    private func readPin() throws -> Data {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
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
}
