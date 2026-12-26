// Which page origins does YouTube's embedded player accept in WebKit? YouTube refuses to play (error 153)
// when the embedding page sends no HTTP Referer, and pages on a custom scheme (Capacitor's
// capacitor://localhost) send none. Loads the IFrame player from several origins and prints what it says, the
// text of the player's own error screen included: a refusal of the machine's address ("confirm you're not a
// bot") arrives as the same error 150 as a song whose owner forbids embedding. "W" opens the video on
// youtube.com itself, for comparison.
// Needs the network and YouTube, so it reports and never decides a build. CI (macOS):
//   swift ios/Tests/youtube-embed-origins.swift
import AppKit
import WebKit

let port = 47931
let seconds = 14.0
// YouTube's own demo video (embeddable everywhere), and two songs
let videos = ["M7lc1UVf-VE", "dQw4w9WgXcQ", "lYBUbBu4W08"]
let readScreen = """
if (location.hostname.endsWith('youtube.com')) {
  let last = '';
  setInterval(() => {
    const e = document.querySelector('.ytp-error, yt-playability-error-supported-renderers, #error-screen');
    const v = document.querySelector('video');
    const now = (e && e.innerText.trim() ? 'SCREEN "' + e.innerText.trim().replace(/\\s+/g, ' ').slice(0, 220) + '"' : '')
      + (v && v.currentTime > 0 ? ' video plays, ' + v.videoWidth + 'x' + v.videoHeight : '');
    if (now && now !== last) { last = now; webkit.messageHandlers.log.postMessage(now); }
  }, 1000);
}
"""

func html(_ video: String, _ extraVars: String) -> String {
    return """
    <!doctype html><html><head><meta charset="utf-8"><title>probe</title></head><body><div id="p"></div><script>
    const log = (m) => webkit.messageHandlers.log.postMessage(String(m));
    log('page origin ' + location.origin);
    window.onYouTubeIframeAPIReady = () => {
      const p = new YT.Player('p', { videoId: '\(video)', width: 320, height: 180,
        playerVars: Object.assign({ autoplay: 1, controls: 0, playsinline: 1 }, \(extraVars)),
        events: {
          onReady: () => { log('ready'); p.playVideo(); setInterval(() => log('t=' + p.getCurrentTime().toFixed(1) + ' state=' + p.getPlayerState()), 6000); },
          onStateChange: (e) => log('state ' + e.data),
          onError: (e) => log('ERROR ' + e.data) } });
    };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => log('iframe_api did not load'); document.head.appendChild(s);
    </script></body></html>
    """
}

final class Probe: NSObject, WKURLSchemeHandler, WKScriptMessageHandler {
    var page = ""
    var name = ""
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let data = page.data(using: .utf8)!
        task.didReceive(HTTPURLResponse(url: task.request.url!, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "text/html"])!)
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        print("[\(name)] \(message.body)")
    }
}

NSApplication.shared.setActivationPolicy(.accessory)
setvbuf(stdout, nil, _IOLBF, 0)

func run(_ name: String, _ page: String, load: (WKWebView) -> Void) {
    let probe = Probe()
    probe.name = name
    probe.page = page
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    config.mediaTypesRequiringUserActionForPlayback = []
    config.setURLSchemeHandler(probe, forURLScheme: "capacitor")
    config.userContentController.add(probe, name: "log")
    config.userContentController.addUserScript(WKUserScript(source: readScreen, injectionTime: .atDocumentEnd, forMainFrameOnly: false))
    let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 480, height: 320), styleMask: [.titled], backing: .buffered, defer: false)
    let webView = WKWebView(frame: window.contentView!.bounds, configuration: config)
    window.contentView!.addSubview(webView)
    window.orderFrontRegardless()
    load(webView)
    RunLoop.main.run(until: Date().addingTimeInterval(seconds))
    webView.stopLoading()
    config.userContentController.removeScriptMessageHandler(forName: "log")
    window.orderOut(nil)
}

let directory = URL(fileURLWithPath: NSTemporaryDirectory()).appendingPathComponent("embed-probe-\(getpid())")
try! FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
let server = Process()
server.executableURL = URL(fileURLWithPath: "/usr/bin/env")
server.arguments = ["python3", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", directory.path]
server.standardError = FileHandle.nullDevice
server.standardOutput = FileHandle.nullDevice
try! server.run()
RunLoop.main.run(until: Date().addingTimeInterval(2))

run("A capacitor://localhost", html(videos[0], "{}")) { $0.load(URLRequest(url: URL(string: "capacitor://localhost/")!)) }
for video in videos {
    try! html(video, "{ origin: location.origin }").write(to: directory.appendingPathComponent("index.html"), atomically: true, encoding: .utf8)
    run("C http://localhost server \(video)", "") { $0.load(URLRequest(url: URL(string: "http://localhost:\(port)/")!)) }
    run("D baseURL https://localhost \(video)", "") { $0.loadHTMLString(html(video, "{ origin: location.origin }"), baseURL: URL(string: "https://localhost/")!) }
    run("E baseURL https://com.metrolist.music \(video)", "") { $0.loadHTMLString(html(video, "{ origin: location.origin }"), baseURL: URL(string: "https://com.metrolist.music/")!) }
    run("W youtube.com \(video)", "") { $0.load(URLRequest(url: URL(string: "https://www.youtube.com/watch?v=\(video)")!)) }
}
server.terminate()
