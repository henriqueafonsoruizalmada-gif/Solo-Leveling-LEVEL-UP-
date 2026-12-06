import Foundation
import SwiftUI

private struct RewardSnapshot: Decodable {
    struct HistoryEntry: Decodable {
        let xp: Double
        let name: String?
        let date: String?
    }
    struct RewardEntry: Decodable {
        let id: String
        let name: String
        let url: String?
        let cost: Double
        let duration: Double
        let requirement: Double
    }
    struct RedemptionEntry: Decodable {
        let id: String?
        let rewardId: String
        let name: String?
        let url: String?
        let xpCost: Double
        let claimedAt: Double
        let expiresAt: Double
    }

    let history: [HistoryEntry]
    let rewards: [RewardEntry]
    let redemptions: [RedemptionEntry]
}

struct NativeRewardApprovalRequest: Identifiable {
    let id: String
    let name: String
    let xpCost: Int
    let durationMinutes: Int
    let requiredCompletions: Int
    let availableXP: Int
    let completedCount: Int
    let recentCompletions: [String]
}

@MainActor
final class NativeRewardApprovalModel: ObservableObject {
    @Published var pendingRequest: NativeRewardApprovalRequest?

    private let manager: ScreenTimeAccessManager
    private let pinStore = TrustedPinStore()
    private var snapshot: RewardSnapshot?
    private var reply: (([String: Any]) -> Void)?

    init(manager: ScreenTimeAccessManager) {
        self.manager = manager
    }

    func receive(_ body: [String: Any], reply: @escaping ([String: Any]) -> Void) {
        guard let type = body["type"] as? String else { return }

        if body["snapshot"] != nil {
            snapshot = nil
            if let object = body["snapshot"] as? [String: Any],
               let data = try? JSONSerialization.data(withJSONObject: object),
               let decoded = try? JSONDecoder().decode(RewardSnapshot.self, from: data) {
                snapshot = decoded
            }
        }
        manager.refreshProtectionState()

        switch type {
        case "syncState":
            guard snapshot != nil else {
                reply(["type": "levelUpNativeResponse", "request": "syncState", "status": "invalid-snapshot"])
                return
            }
            var response: [String: Any] = [
                "type": "levelUpNativeResponse",
                "request": "syncState",
                "status": "synced",
                "nativeRedemptions": manager.nativeRedemptionHistoryRecords()
            ]
            if let active = manager.activeRedemptionRecord() {
                response["nativeRedemption"] = active
            }
            reply(response)

        case "claimReward":
            guard pendingRequest == nil, self.reply == nil else {
                reply(["type": "levelUpNativeResponse", "request": "claimReward", "status": "denied",
                       "message": "Já existe uma aprovação de recompensa em andamento. Finalize-a antes de solicitar outra."])
                return
            }
            if let rewardId = body["rewardId"] as? String,
               let reward = snapshot?.rewards.first(where: { $0.id == rewardId }),
               reward.duration < 15 || reward.duration > 1439 {
                reply(["type": "levelUpNativeResponse", "request": "claimReward", "status": "denied",
                       "message": "No iOS, a Apple exige uma janela de pelo menos 15 minutos. Configure até 23h59 para esta recompensa."])
                return
            }
            guard body["snapshot"] != nil,
                  snapshot != nil,
                  let rewardId = body["rewardId"] as? String,
                  let request = makeRequest(rewardId: rewardId) else {
                reply(["type": "levelUpNativeResponse", "request": "claimReward", "status": "denied",
                       "message": "Não foi possível validar os requisitos da recompensa. Sincronize o progresso e tente novamente."])
                return
            }
            guard manager.protectionEnabled, manager.isAuthorized, manager.hasSelection,
                  manager.canPersistNativeState, pinStore.isConfigured, !manager.hasActiveReward else {
                reply(["type": "levelUpNativeResponse", "request": "claimReward", "status": "denied",
                       "message": "Ative a proteção, selecione aplicativos/sites e configure o PIN antes de resgatar."])
                return
            }
            self.reply = reply
            pendingRequest = request

        default:
            reply(["type": "levelUpNativeResponse", "request": type, "status": "unsupported"])
        }
    }

    func approvePendingReward(trustedPIN: String) {
        guard let request = pendingRequest,
              let current = makeRequest(rewardId: request.id),
              current.name == request.name,
              current.xpCost == request.xpCost,
              current.durationMinutes == request.durationMinutes,
              current.requiredCompletions == request.requiredCompletions,
              current.availableXP == request.availableXP,
              current.completedCount == request.completedCount,
              current.recentCompletions == request.recentCompletions else {
            finish(status: "denied", message: "Os dados ou o progresso mudaram durante a aprovação. Sincronize e solicite novamente.")
            return
        }

        let now = Date()
        let redemptionId = "native-" + UUID().uuidString
        let expiration = now.addingTimeInterval(TimeInterval(request.durationMinutes * 60))
        let record: [String: Any] = [
            "id": redemptionId,
            "rewardId": request.id,
            "name": request.name,
            "url": rewardURL(for: request.id),
            "xpCost": request.xpCost,
            "claimedAt": now.timeIntervalSince1970 * 1000,
            "expiresAt": expiration.timeIntervalSince1970 * 1000
        ]

        do {
            let actualExpiration = try manager.beginValidatedRewardPeriod(
                minutes: request.durationMinutes,
                redemptionRecord: record,
                trustedPIN: trustedPIN
            )
            var responseRecord = record
            responseRecord["expiresAt"] = actualExpiration.timeIntervalSince1970 * 1000
            finish(status: "approved", record: responseRecord)
        } catch {
            finish(status: "denied", message: error.localizedDescription)
        }
    }

    func cancelPendingReward() {
        finish(status: "denied", message: "Resgate cancelado pela pessoa de confiança.")
    }

    private func makeRequest(rewardId: String) -> NativeRewardApprovalRequest? {
        guard let snapshot,
              let reward = snapshot.rewards.first(where: { $0.id == rewardId }),
              reward.cost.isFinite, reward.duration.isFinite, reward.requirement.isFinite,
              reward.cost >= 1, reward.cost <= 1_000_000, reward.cost.rounded() == reward.cost,
              reward.duration >= 15, reward.duration <= 1439, reward.duration.rounded() == reward.duration,
              reward.requirement >= 0, reward.requirement <= 100_000,
              reward.requirement.rounded() == reward.requirement,
              !reward.name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            return nil
        }

        let earned = snapshot.history.reduce(0.0) { $0 + max(0, $1.xp) }
        var spent = snapshot.redemptions.reduce(0.0) { $0 + max(0, $1.xpCost) }
        let pwaIds = Set(snapshot.redemptions.compactMap { $0.id })
        let nativeRecords = manager.nativeRedemptionHistoryRecords() + (manager.activeRedemptionRecord().map { [$0] } ?? [])
        for record in nativeRecords {
            guard let id = record["id"] as? String, !pwaIds.contains(id) else { continue }
            let amount = (record["xpCost"] as? NSNumber)?.doubleValue ?? 0
            spent += max(0, amount)
        }
        guard earned.isFinite, spent.isFinite,
              earned <= 1_000_000_000_000, spent <= 1_000_000_000_000 else { return nil }

        let available = max(0, earned - spent)
        let completed = snapshot.history.count
        let nativeActive = manager.activeRedemptionRecord().map {
            ($0["rewardId"] as? String) == rewardId
        } ?? false
        let pwaActive = snapshot.redemptions.contains {
            $0.rewardId == rewardId && $0.expiresAt > Date().timeIntervalSince1970 * 1000
        }
        guard !nativeActive, !pwaActive,
              available >= reward.cost, completed >= Int(reward.requirement) else {
            return nil
        }

        let recent = snapshot.history.suffix(5).reversed().map { entry in
            let date = entry.date ?? "Data não informada"
            let name = entry.name ?? "Missão"
            let xp = Int(min(max(0, entry.xp), 1_000_000))
            return "\(date) — \(name) (+\(xp) XP)"
        }

        return NativeRewardApprovalRequest(
            id: reward.id,
            name: reward.name,
            xpCost: Int(reward.cost),
            durationMinutes: Int(reward.duration),
            requiredCompletions: Int(reward.requirement),
            availableXP: Int(available),
            completedCount: completed,
            recentCompletions: recent
        )
    }

    private func rewardURL(for rewardId: String) -> String {
        snapshot?.rewards.first(where: { $0.id == rewardId })?.url ?? ""
    }

    private func finish(status: String, message: String? = nil, record: [String: Any]? = nil) {
        var response: [String: Any] = [
            "type": "levelUpNativeResponse",
            "request": "claimReward",
            "status": status
        ]
        if let message { response["message"] = message }
        if let record { response["redemption"] = record }
        reply?(response)
        reply = nil
        pendingRequest = nil
    }
}

struct NativeRewardApprovalView: View {
    @ObservedObject var model: NativeRewardApprovalModel
    let request: NativeRewardApprovalRequest

    var body: some View {
        NavigationStack {
            VStack(spacing: 20) {
                VStack(spacing: 8) {
                    Text("APROVAÇÃO DE RECOMPENSA")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.secondary)
                    Text(request.name)
                        .font(.title2.bold())
                    Text("\(request.xpCost) XP · \(request.durationMinutes) minutos")
                        .font(.headline)
                    Text("Saldo informado: \(request.availableXP) XP · Missões registradas: \(request.completedCount)")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
                VStack(alignment: .leading, spacing: 6) {
                    Text("Últimas atividades registradas")
                        .font(.subheadline.weight(.semibold))
                    ForEach(request.recentCompletions.indices, id: \.self) { index in
                        Text("• \(request.recentCompletions[index])")
                            .font(.footnote)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Text("A pessoa de confiança deve conferir se os requisitos foram realmente cumpridos e inserir o PIN. O histórico é autodeclarado, não uma prova automática. A liberação começa somente após a confirmação.")
                    .font(.subheadline)
                    .multilineTextAlignment(.center)
                TrustedPinEntryView { pin in
                    model.approvePendingReward(trustedPIN: pin)
                }
                Spacer()
                Button("Cancelar resgate", role: .cancel) {
                    model.cancelPendingReward()
                }
            }
            .padding()
            .navigationTitle("Confirmar resgate")
            .navigationBarTitleDisplayMode(.inline)
        }
        .interactiveDismissDisabled()
    }
}