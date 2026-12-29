// Ebbwall as a Mac app: one window showing the game file, with saves as real files. Nothing goes online.
// --test FILE.js : no window on screen, runs the script in the page, prints what it returns, quits.
import Cocoa
import WebKit
import Darwin

let args = CommandLine.arguments
let testFile = args.firstIndex(of: "--test").flatMap { args.count > $0 + 1 ? args[$0 + 1] : nil }

// The page's engine can set its clean-up limit far too high while a big game loads, and then let old data pile up (7 GB in half an hour was seen).
// So: one clean-up when a game has been opened (the page asks, op "gc"), and one whenever the page has grown past the limit.
func foot_mb(_ pid: Int32) -> Double {
  var u = rusage_info_v4()
  let k = withUnsafeMutablePointer(to: &u) { $0.withMemoryRebound(to: rusage_info_t?.self, capacity: 1) { proc_pid_rusage(pid, RUSAGE_INFO_V4, $0) } }
  return k == 0 ? Double(u.ri_phys_footprint) / 1e6 : 0
}
final class Clean {
  static var limit = 2400.0, last = Date.distantPast, times = 0
  static func now(_ w: WKWebView) -> Bool {
    typealias F = @convention(c) (UnsafeRawPointer) -> Void
    guard let f = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "WKContextGarbageCollectJavaScriptObjects") else { return false }
    let pool = w.configuration.processPool; last = Date(); times += 1
    unsafeBitCast(f, to: F.self)(UnsafeRawPointer(Unmanaged.passUnretained(pool).toOpaque())); return true
  }
  static func size(_ w: WKWebView) -> Double {
    let k = "_webProcessIdentifier"
    return w.responds(to: NSSelectorFromString(k)) ? foot_mb((w.value(forKey: k) as? NSNumber)?.int32Value ?? 0) : 0
  }
  static func watch(_ w: WKWebView) {
    Timer.scheduledTimer(withTimeInterval: 15, repeats: true) { [weak w] _ in
      guard let w, Date().timeIntervalSince(last) > 60, size(w) > limit, now(w) else { return }
      DispatchQueue.main.asyncAfter(deadline: .now() + 20) { limit = max(2400, size(w) * 1.3) } // a game that is truly this big is not cleaned over and over
    }
  }
}

final class Saves: NSObject, WKScriptMessageHandlerWithReply {
  let dir: URL
  override init() {
    let base = testFile == nil ? FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0] : FileManager.default.temporaryDirectory
    dir = base.appendingPathComponent(testFile == nil ? "Ebbwall" : "Ebbwall-test", isDirectory: true)
    super.init(); try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
  }
  // names are letters, digits, dash, underscore and dot only, so a save can never land outside the folder
  func url(_ n: Any?) -> URL? {
    guard let s = n as? String, s.range(of: "^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,80}$", options: .regularExpression) != nil else { return nil }
    return dir.appendingPathComponent(s)
  }
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler r: @escaping (Any?, String?) -> Void) {
    guard let b = m.body as? [String: Any], let op = b["op"] as? String else { return r(nil, "bad request") }
    do {
      switch op {
      case "list": r(try FileManager.default.contentsOfDirectory(atPath: dir.path).filter { !$0.hasPrefix(".") }.sorted(), nil)
      case "read":
        guard let u = url(b["name"]) else { return r(nil, "bad name") }
        r((try? Data(contentsOf: u)).map { String(decoding: $0, as: UTF8.self) } ?? NSNull(), nil) // a file cut in the middle of a letter is read too, so that the game can say it is broken
      case "write": // atomic: the old file stays until the new one is whole
        guard let u = url(b["name"]), let t = b["text"] as? String else { return r(nil, "bad name") }
        try t.write(to: u, atomically: true, encoding: .utf8); r(true, nil)
      case "full": NSApp.windows.first?.toggleFullScreen(nil); r(true, nil)
      case "gc": r(m.webView.map { Clean.now($0) } ?? false, nil)
      case "quit": r(true, nil); DispatchQueue.main.async { NSApp.terminate(nil) }
      default: r(nil, "unknown")
      }
    } catch { r(nil, error.localizedDescription) }
  }
}

final class App: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate {
  var win: NSWindow!, web: WKWebView!; let saves = Saves(); var closing = false
  func applicationDidFinishLaunching(_ n: Notification) {
    let cfg = WKWebViewConfiguration(), uc = cfg.userContentController
    uc.addScriptMessageHandler(saves, contentWorld: .page, name: "mac")
    uc.addUserScript(WKUserScript(source: "(()=>{const f=(op,x={})=>window.webkit.messageHandlers.mac.postMessage({op,...x});window.mac={list:()=>f('list'),read:name=>f('read',{name}),write:(name,text)=>f('write',{name,text}),gc:()=>f('gc'),full:()=>f('full'),quit:()=>f('quit')}})()", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    cfg.mediaTypesRequiringUserActionForPlayback = []
    let r = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
    let size = testFile == nil ? r : NSRect(x: 0, y: 0, width: 1440, height: 900)
    web = WKWebView(frame: size, configuration: cfg); web.navigationDelegate = self; web.uiDelegate = self
    web.setValue(false, forKey: "drawsBackground")
    win = NSWindow(contentRect: size, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: testFile != nil)
    win.title = "Ebbwall"; win.backgroundColor = .black; win.contentView = web; win.minSize = NSSize(width: 1100, height: 700); win.collectionBehavior = [.fullScreenPrimary]; win.isReleasedWhenClosed = false
    let html = Bundle.main.url(forResource: "ebbwall4", withExtension: "html") ?? URL(fileURLWithPath: "ebbwall4.html")
    Clean.watch(web)
    var page = html
    if testFile != nil, let i = args.firstIndex(of: "--query"), args.count > i + 1, var c = URLComponents(url: html, resolvingAgainstBaseURL: false) { c.query = args[i + 1]; page = c.url ?? html }
    web.loadFileURL(page, allowingReadAccessTo: html)
    if testFile == nil { win.setFrameAutosaveName("main"); win.makeKeyAndOrderFront(nil); win.makeFirstResponder(web); NSApp.activate(ignoringOtherApps: true) }
  }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    guard let f = testFile, let js = try? String(contentsOfFile: f, encoding: .utf8) else { return }
    w.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { r in
      switch r { case .success(let v): print("OK", v); case .failure(let e): print("FAILED", e) }
      exit(0)
    }
  }
  // only the game's own file may load
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler d: @escaping (WKNavigationActionPolicy) -> Void) { d(a.request.url?.isFileURL == true || a.request.url?.scheme == "about" ? .allow : .cancel) }
  func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler c: @escaping (Bool) -> Void) {
    let a = NSAlert(); a.messageText = m; a.addButton(withTitle: "OK"); a.addButton(withTitle: "Cancel"); c(a.runModal() == .alertFirstButtonReturn)
  }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }
  func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { testFile == nil }
  // give the game a moment to save before quitting
  func applicationShouldTerminate(_ s: NSApplication) -> NSApplication.TerminateReply {
    if closing || testFile != nil { return .terminateNow }; closing = true
    var done = false; let end = { if !done { done = true; s.reply(toApplicationShouldTerminate: true) } }
    web.callAsyncJavaScript("if (window.G && G.saveNow) await G.saveNow(); return 1", arguments: [:], in: nil, in: .page) { _ in end() }
    DispatchQueue.main.asyncAfter(deadline: .now() + 2, execute: end); return .terminateLater
  }
}

let app = NSApplication.shared, d = App()
app.setActivationPolicy(testFile == nil ? .regular : .prohibited)
let bar = NSMenu(), a = NSMenuItem(), am = NSMenu(), e = NSMenuItem(), v = NSMenuItem(), vm = NSMenu(title: "View")
am.addItem(withTitle: "Hide Ebbwall", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h"); am.addItem(withTitle: "Quit Ebbwall", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
let fs = vm.addItem(withTitle: "Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f"); fs.keyEquivalentModifierMask = [.command, .control]
a.submenu = am; v.submenu = vm; bar.addItem(a); bar.addItem(v); app.mainMenu = bar
app.delegate = d; app.run()
