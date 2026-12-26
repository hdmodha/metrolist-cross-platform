import Foundation
import WebKit

/// Gives the app's page the address `https://localhost` (the Android app's address too) instead of
/// Capacitor's `capacitor://localhost`.
///
/// YouTube's embedded player refuses every video with error 153 when the embedding page sends no HTTP
/// Referer, and WebKit sends none for a page on a custom scheme (measured: `ios/Tests/youtube-embed-origins.swift`).
/// WKWebView cannot serve `https` itself, so the page is one self-contained document (scripts, styles
/// and fonts inlined by `npm run native:prepare`, `scripts/prepare-native.mjs`) loaded with that base URL:
/// no request ever goes to the address, and no local server is needed.
final class AppPage {
    static let address = URL(string: "https://localhost/")!
    /// In the app bundle, next to Capacitor's copy of `index.html`.
    private static let file = "public/metrolist-page.html"

    enum Decision: Equatable {
        /// Cancel this navigation and load our page (at this URL) instead.
        case loadPage(URL)
        case allow
        /// Not about the app's page: Capacitor decides.
        case ignore
    }

    private weak var webView: WKWebView?
    private let localScheme: String
    private var html: String?
    /// Our own `loadHTMLString` asks for permission like any navigation.
    private var expectsOwnLoad = false

    init(webView: WKWebView?, localScheme: String) {
        self.webView = webView
        self.localScheme = localScheme
        if let url = Bundle.main.resourceURL?.appendingPathComponent(AppPage.file) {
            html = try? String(contentsOf: url, encoding: .utf8)
        }
        if html == nil { MetrolistLog.error("\(AppPage.file) missing (npm run native:prepare): YouTube will refuse to play (error 153)") }
    }

    /// Main thread. `true`: cancel, `false`: allow, `nil`: Capacitor decides.
    func shouldOverride(_ action: WKNavigationAction) -> NSNumber? {
        guard html != nil, action.targetFrame?.isMainFrame == true, let url = action.request.url else { return nil }
        let decision = AppPage.decide(url: url, isReload: action.navigationType == .reload, isOwnLoad: expectsOwnLoad, localScheme: localScheme)
        switch decision {
        case .ignore:
            return nil
        case .allow:
            expectsOwnLoad = false
            return false
        case .loadPage(let address):
            DispatchQueue.main.async { [weak self] in self?.load(address) }
            return true
        }
    }

    static func decide(url: URL, isReload: Bool, isOwnLoad: Bool, localScheme: String) -> Decision {
        // Capacitor's first load
        if url.scheme == localScheme { return .loadPage(address) }
        guard url.scheme == "https", url.host == address.host, url.port == nil else { return .ignore }
        if isOwnLoad { return .allow }
        // A reload (also Capacitor's, after iOS ended the web process) would ask the network for the page
        return isReload ? .loadPage(url) : .allow
    }

    private func load(_ address: URL) {
        guard let webView = webView, let html = html else { return }
        MetrolistLog.info("Loading the app at https://localhost")
        expectsOwnLoad = true
        webView.loadHTMLString(html, baseURL: address)
    }
}
