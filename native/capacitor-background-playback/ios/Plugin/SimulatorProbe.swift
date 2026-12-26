#if targetEnvironment(simulator)
import UIKit
import WebKit

/// CI's end-to-end check of the iOS app, compiled into simulator builds only (never into an app for a
/// device): started with METROLIST_PROBE=1, it searches, plays the first song, reloads the page, and
/// writes what it saw to Documents/metrolist-probe.txt. The workflow also sends the app to the background.
final class SimulatorProbe {
    private weak var webView: WKWebView?
    private let snapshot: () -> PlaybackSnapshot?
    private var timer: Timer?
    private let file = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("metrolist-probe.txt")
    private let started = Date()

    init?(webView: WKWebView?, snapshot: @escaping () -> PlaybackSnapshot?) {
        guard ProcessInfo.processInfo.environment["METROLIST_PROBE"] == "1" else { return nil }
        self.webView = webView
        self.snapshot = snapshot
        try? "".write(to: file, atomically: true, encoding: .utf8)
        at(6) { $0.page("START") }
        at(7) { $0.webView?.reload() }
        at(12) { $0.page("RELOADED") }
        at(13) { $0.run("localStorage.setItem('metrolist.probe', 'kept'); location.hash = '#/search?q=rick%20astley%20never%20gonna%20give%20you%20up'; 'searching'") }
        at(20) { $0.run("(() => { const b = document.querySelector('.song-row button'); if (!b) return 'NO RESULTS ' + document.querySelector('main').innerText.slice(0, 200); b.click(); return 'PLAY ' + b.getAttribute('aria-label'); })()") }
        at(22) { $0.watch() }
        at(75) { $0.run("location.hash = '#/debug'; 'debug log'") }
        at(77) { $0.run("'DEBUG LOG\\n' + document.querySelector('main').innerText") }
        at(80) { $0.write("DONE") }
    }

    private func at(_ seconds: Double, _ step: @escaping (SimulatorProbe) -> Void) {
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds) { [weak self] in
            if let self = self { step(self) }
        }
    }

    private func page(_ label: String) {
        run("'\(label) ' + JSON.stringify({ origin: location.origin, main: !!document.querySelector('main'), nav: !!document.querySelector('nav[aria-label=\"Main\"]'), stored: localStorage.getItem('metrolist.probe') })")
    }

    private func run(_ script: String) {
        webView?.evaluateJavaScript(script) { [weak self] value, error in
            self?.write(error.map { "SCRIPT ERROR \($0)" } ?? "\(value ?? "nothing")")
        }
    }

    private func watch() {
        timer = Timer.scheduledTimer(withTimeInterval: 3, repeats: true) { [weak self] _ in
            guard let self = self else { return }
            let app = UIApplication.shared.applicationState == .background ? "background" : "foreground"
            self.write("PLAYER \(app) \(self.snapshot().map { "\($0.state.rawValue) at \(Int($0.positionMs)) ms of \(Int($0.durationMs)), \($0.title)" } ?? "nothing")")
        }
    }

    private func write(_ line: String) {
        let text = "[\(Int(Date().timeIntervalSince(started))) s] \(line)\n"
        guard let handle = try? FileHandle(forWritingTo: file) else { return }
        handle.seekToEndOfFile()
        handle.write(text.data(using: .utf8)!)
        handle.closeFile()
    }
}
#endif
