// Which page addresses does YouTube's embedded player accept in WebKit, and does a song really start?
// YouTube refuses to play (error 153) when the embedding page sends no HTTP Referer, and pages on a custom
// scheme (Capacitor's capacitor://localhost) send none; the iOS app therefore loads its page as
// https://localhost (AppPage.swift). For each address this starts the player by itself, then muted, then
// with a click, prints what the player says, and ends with one RESULT line per video.
//
// Needs the network and YouTube, so it reports and never decides a build. YouTube refuses data-centre
// addresses ("confirm you're not a bot", reported as error 150), so on CI most videos do not play. On a Mac:
//   swift ios/Tests/youtube-embed-origins.swift
import AppKit
import WebKit

let port = 47931

/// In YouTube's frame: the state of its video element and the text on screen, whenever they change.
let readFrame = """
if (location.hostname.endsWith('youtube.com')) {
  let last = '';
  setInterval(() => {
    const v = document.querySelector('video');
    const p = document.querySelector('.html5-video-player');
    const now = 'frame: page ' + document.visibilityState
      + (v ? ', video ' + (v.paused ? 'paused' : 'running') + ' ready=' + v.readyState + ' network=' + v.networkState + (v.muted ? ' muted' : '')
        + (v.currentTime > 0 ? ' moving' : '') + (v.error ? ' MEDIA ERROR ' + v.error.code + ' ' + v.error.message : '') : ', no video element')
      + (p && p.classList.contains('ad-showing') ? ', AD' : '')
      + ', text "' + (document.body ? document.body.innerText : '').trim().replace(/\\s+/g, ' ').slice(0, 160) + '"';
    if (now !== last) { last = now; webkit.messageHandlers.log.postMessage(now); }
  }, 1000);
}
"""

func html(_ video: String) -> String {
    return """
    <!doctype html><html><head><meta charset="utf-8"><title>probe</title></head><body style="margin:0"><div id="p"></div><script>
    const log = (m) => webkit.messageHandlers.log.postMessage(String(m));
    let p, how = 'by itself', played = '', error = '';
    const vars = { autoplay: 1, controls: 0, playsinline: 1 };
    if (location.protocol.startsWith('http')) vars.origin = location.origin;
    window.onYouTubeIframeAPIReady = () => {
      p = new YT.Player('p', { videoId: '\(video)', width: 320, height: 180, playerVars: vars,
        events: {
          onReady: () => { log('ready'); p.playVideo(); },
          onStateChange: (e) => log('state ' + e.data),
          onAutoplayBlocked: () => log('AUTOPLAY BLOCKED by the browser'),
          onError: (e) => { error = ' (error ' + e.data + ')'; log('ERROR ' + e.data); } } });
      setInterval(() => {
        if (!played && p.getPlayerState && p.getPlayerState() === 1 && p.getCurrentTime() > 0.3) { played = how; log('PLAYING ' + how); }
      }, 300);
    };
    window.attempt = (name) => {
      if (played || !p || !p.playVideo) return false;
      how = name;
      if (name === 'only muted') { p.mute(); p.playVideo(); } else { p.unMute(); }
      return true;
    };
    window.result = () => 'RESULT: ' + (played ? 'plays ' + played : 'does not play' + error);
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

/// Handles the app's events meanwhile, so windows count as visible and clicks arrive.
func wait(_ seconds: Double) {
    let end = Date().addingTimeInterval(seconds)
    while Date() < end {
        if let event = NSApplication.shared.nextEvent(matching: .any, until: min(end, Date().addingTimeInterval(0.1)), inMode: .default, dequeue: true) {
            NSApplication.shared.sendEvent(event)
        }
    }
}

setvbuf(stdout, nil, _IOLBF, 0)
NSApplication.shared.setActivationPolicy(.regular)
NSApplication.shared.finishLaunching()

func run(_ name: String, _ page: String, load: (WKWebView) -> Void) {
    let probe = Probe()
    probe.name = name
    probe.page = page
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    // Like Capacitor's web view
    config.mediaTypesRequiringUserActionForPlayback = []
    config.setURLSchemeHandler(probe, forURLScheme: "capacitor")
    config.userContentController.add(probe, name: "log")
    config.userContentController.addUserScript(WKUserScript(source: readFrame, injectionTime: .atDocumentEnd, forMainFrameOnly: false))
    let window = NSWindow(contentRect: NSRect(x: 200, y: 300, width: 480, height: 320), styleMask: [.titled], backing: .buffered, defer: false)
    window.isReleasedWhenClosed = false
    window.title = name
    let webView = WKWebView(frame: window.contentView!.bounds, configuration: config)
    window.contentView!.addSubview(webView)
    NSApplication.shared.activate(ignoringOtherApps: true)
    window.makeKeyAndOrderFront(nil)
    window.orderFrontRegardless()
    load(webView)
    wait(11)
    webView.evaluateJavaScript("attempt('only muted')") { _, _ in }
    wait(5)
    var click = false
    webView.evaluateJavaScript("attempt('only after a click')") { value, _ in click = (value as? Bool) ?? false }
    wait(0.5)
    if click {
        for type in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
            // The middle of the 320x180 player, at the top left of the page
            if let event = NSEvent.mouseEvent(with: type, location: NSPoint(x: 160, y: 230), modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                                              windowNumber: window.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1) {
                window.sendEvent(event)
            }
        }
        wait(6)
    }
    webView.evaluateJavaScript("log(result())") { _, _ in }
    wait(0.5)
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
wait(2)

print("macOS \(ProcessInfo.processInfo.operatingSystemVersionString)")
// The iOS app's address, with a song, YouTube's own demo video and another song
for video in ["lYBUbBu4W08", "M7lc1UVf-VE", "dQw4w9WgXcQ"] {
    run("app address, \(video)", "") { $0.loadHTMLString(html(video), baseURL: URL(string: "https://localhost/")!) }
}
// For comparison: a page from a real web server, and Capacitor's own address (error 153)
try! html("dQw4w9WgXcQ").write(to: directory.appendingPathComponent("index.html"), atomically: true, encoding: .utf8)
run("web server, dQw4w9WgXcQ", "") { $0.load(URLRequest(url: URL(string: "http://localhost:\(port)/")!)) }
run("capacitor address, dQw4w9WgXcQ", html("dQw4w9WgXcQ")) { $0.load(URLRequest(url: URL(string: "capacitor://localhost/")!)) }
server.terminate()
try? FileManager.default.removeItem(at: directory)
