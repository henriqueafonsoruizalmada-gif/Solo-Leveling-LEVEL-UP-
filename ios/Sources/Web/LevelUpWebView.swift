import SwiftUI
import UIKit
import WebKit

struct LevelUpWebView: UIViewRepresentable {
    let approvalModel: NativeRewardApprovalModel

    func makeCoordinator() -> Coordinator {
        Coordinator(approvalModel: approvalModel)
    }

    func makeUIView(context: Context) -> WKWebView {
        let controller = WKUserContentController()
        controller.add(context.coordinator, name: "levelUp")
        let configuration = WKWebViewConfiguration()
        configuration.userContentController = controller
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.navigationDelegate = context.coordinator
        view.uiDelegate = context.coordinator
        view.allowsBackForwardNavigationGestures = true
        view.load(URLRequest(url: LevelUpWebBridge.appURL))
        context.coordinator.webView = view
        return view
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    static func dismantleUIView(_ uiView: WKWebView, coordinator: Coordinator) {
        uiView.configuration.userContentController.removeScriptMessageHandler(forName: "levelUp")
        uiView.navigationDelegate = nil
        uiView.uiDelegate = nil
        coordinator.webView = nil
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
        weak var webView: WKWebView?
        private let approvalModel: NativeRewardApprovalModel

        init(approvalModel: NativeRewardApprovalModel) {
            self.approvalModel = approvalModel
        }

        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = navigationAction.request.url, url.scheme == "https" else {
                decisionHandler(.cancel)
                return
            }
            if url.host == LevelUpWebBridge.allowedHost {
                decisionHandler(.allow)
            } else {
                if navigationAction.targetFrame?.isMainFrame == true {
                    UIApplication.shared.open(url)
                }
                decisionHandler(.cancel)
            }
        }

        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = navigationAction.request.url, url.scheme == "https" {
                UIApplication.shared.open(url)
            }
            return nil
        }

        func userContentController(_ userContentController: WKUserContentController,
                                   didReceive message: WKScriptMessage) {
            guard message.name == "levelUp",
                  message.frameInfo.isMainFrame,
                  message.frameInfo.securityOrigin.protocol == "https",
                  message.frameInfo.securityOrigin.host == LevelUpWebBridge.allowedHost,
                  let body = message.body as? [String: Any] else { return }

            Task { @MainActor [weak self] in
                self?.approvalModel.receive(body) { [weak self] response in
                    self?.send(response)
                }
            }
        }

        private func send(_ response: [String: Any]) {
            guard let webView,
                  let data = try? JSONSerialization.data(withJSONObject: response),
                  let json = String(data: data, encoding: .utf8) else { return }
            webView.evaluateJavaScript(
                "window.dispatchEvent(new CustomEvent('levelUpNativeResponse', { detail: \(json) }));"
            )
        }
    }
}