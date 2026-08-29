import Foundation
import WebKit

/// Native agent-browser service. Owns one **sandboxed** WKWebView per browser
/// tab, referenced by an opaque tabId the renderer never resolves to an engine.
/// JavaScript runs but is isolated: no `file://` access to the project, no
/// message-handler bridge to the host controller. A navigation delegate enforces
/// a scheme allowlist (https, plus loopback/dev-server http for local preview —
/// the web-preview workflow already relies on that) and reports every state
/// change back as a `browser.page` event. The renderer draws only chrome; it
/// never renders active content itself (BAN-002).
final class BrowserService: NSObject, WKNavigationDelegate {
    struct Page {
        let tabId: String
        let url: String
        let title: String
        let loading: Bool
        let canGoBack: Bool
        let canGoForward: Bool
        let error: String?
    }

    /// Emitter injected by the host controller (serializes a browser.page event).
    var onPage: ((Page) -> Void)?

    private var webViews: [String: WKWebView] = [:]
    private var tabForWebView: [ObjectIdentifier: String] = [:]
    private var urlForTab: [String: String] = [:]
    private var seq = 0

    private let allowedSchemes: Set<String> = ["https", "http", "about"]

    // MARK: - Commands (all called on the main thread; WKWebView is main-only)

    /// Open a new sandboxed tab. Returns the minted opaque tabId (nil if blocked).
    @discardableResult
    func open(url: String) -> String? {
        guard let normalized = validate(url) else {
            let tabId = mintId()
            emit(tabId: tabId, url: url, title: "", loading: false, error: "blocked or invalid URL")
            return tabId
        }
        let tabId = mintId()
        let config = WKWebViewConfiguration()
        // Non-persistent data store: no shared cookies/localStorage with anything else.
        config.websiteDataStore = .nonPersistent()
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webViews[tabId] = webView
        tabForWebView[ObjectIdentifier(webView)] = tabId
        load(tabId: tabId, url: normalized)
        return tabId
    }

    func navigate(tabId: String, url: String) {
        guard webViews[tabId] != nil else { return }
        guard let normalized = validate(url) else {
            emit(tabId: tabId, url: url, title: "", loading: false, error: "blocked or invalid URL")
            return
        }
        load(tabId: tabId, url: normalized)
    }

    func back(tabId: String) { webViews[tabId]?.goBack(); reportState(tabId: tabId) }
    func forward(tabId: String) { webViews[tabId]?.goForward(); reportState(tabId: tabId) }
    func reload(tabId: String) { webViews[tabId]?.reload(); reportState(tabId: tabId, loadingOverride: true) }

    func close(tabId: String) {
        if let wv = webViews[tabId] {
            wv.stopLoading()
            wv.navigationDelegate = nil
            tabForWebView.removeValue(forKey: ObjectIdentifier(wv))
        }
        webViews.removeValue(forKey: tabId)
        urlForTab.removeValue(forKey: tabId)
    }

    /// The WKWebView for a tab, so the host window can position it under the
    /// renderer's browser surface. The renderer never receives this object.
    func view(for tabId: String) -> WKWebView? { webViews[tabId] }

    // MARK: - Internals

    private func mintId() -> String { seq += 1; return "bw-\(seq)" }

    private func load(tabId: String, url: URL) {
        guard let wv = webViews[tabId] else { return }
        urlForTab[tabId] = url.absoluteString
        emit(tabId: tabId, url: url.absoluteString, title: "", loading: true, error: nil)
        wv.load(URLRequest(url: url))
    }

    /// Scheme allowlist + shape check. Loopback/private http allowed for local dev.
    private func validate(_ raw: String) -> URL? {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: trimmed), let scheme = url.scheme?.lowercased() else { return nil }
        guard allowedSchemes.contains(scheme) else { return nil }
        if scheme == "http" {
            // Only permit http for loopback / private-range dev servers.
            let host = url.host?.lowercased() ?? ""
            let isLocal = host == "localhost" || host == "127.0.0.1" || host.hasPrefix("192.168.") || host.hasPrefix("10.") || host == "0.0.0.0"
            guard isLocal else { return nil }
        }
        return url
    }

    private func reportState(tabId: String, loadingOverride: Bool? = nil) {
        guard let wv = webViews[tabId] else { return }
        emit(
            tabId: tabId,
            url: wv.url?.absoluteString ?? urlForTab[tabId] ?? "",
            title: wv.title ?? "",
            loading: loadingOverride ?? wv.isLoading,
            error: nil
        )
    }

    private func emit(tabId: String, url: String, title: String, loading: Bool, error: String?) {
        guard let wv = webViews[tabId] else {
            onPage?(Page(tabId: tabId, url: url, title: title, loading: loading, canGoBack: false, canGoForward: false, error: error))
            return
        }
        onPage?(Page(tabId: tabId, url: url, title: title, loading: loading, canGoBack: wv.canGoBack, canGoForward: wv.canGoForward, error: error))
    }

    // MARK: - WKNavigationDelegate

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = navigationAction.request.url, validate(url.absoluteString) == nil {
            decisionHandler(.cancel)
            if let tabId = tabForWebView[ObjectIdentifier(webView)] {
                emit(tabId: tabId, url: url.absoluteString, title: webView.title ?? "", loading: false, error: "navigation to a disallowed scheme was blocked")
            }
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        if let tabId = tabForWebView[ObjectIdentifier(webView)] { reportState(tabId: tabId, loadingOverride: true) }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        if let tabId = tabForWebView[ObjectIdentifier(webView)] { reportState(tabId: tabId, loadingOverride: false) }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if let tabId = tabForWebView[ObjectIdentifier(webView)] {
            emit(tabId: tabId, url: webView.url?.absoluteString ?? urlForTab[tabId] ?? "", title: webView.title ?? "", loading: false, error: error.localizedDescription)
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if let tabId = tabForWebView[ObjectIdentifier(webView)] {
            emit(tabId: tabId, url: urlForTab[tabId] ?? "", title: "", loading: false, error: error.localizedDescription)
        }
    }
}
