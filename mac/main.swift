// Ebbwall as a Mac app: one window showing the game file, with saves as real files. Nothing goes online.
// --test FILE.js : no window on screen, runs the script in the page, prints what it returns, quits.
import Cocoa
import WebKit

let args = CommandLine.arguments
let testFile = args.firstIndex(of: "--test").flatMap { args.count > $0 + 1 ? args[$0 + 1] : nil }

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
        r((try? String(contentsOf: u, encoding: .utf8)) ?? NSNull(), nil)
      case "write": // atomic: the old file stays until the new one is whole
        guard let u = url(b["name"]), let t = b["text"] as? String else { return r(nil, "bad name") }
        try t.write(to: u, atomically: true, encoding: .utf8); r(true, nil)
      case "full": NSApp.windows.first?.toggleFullScreen(nil); r(true, nil)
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
    uc.addUserScript(WKUserScript(source: "(()=>{const f=(op,x={})=>window.webkit.messageHandlers.mac.postMessage({op,...x});window.mac={list:()=>f('list'),read:name=>f('read',{name}),write:(name,text)=>f('write',{name,text}),full:()=>f('full'),quit:()=>f('quit')}})()", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    cfg.mediaTypesRequiringUserActionForPlayback = []
    let r = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
    let size = testFile == nil ? r : NSRect(x: 0, y: 0, width: 1440, height: 900)
    web = WKWebView(frame: size, configuration: cfg); web.navigationDelegate = self; web.uiDelegate = self
    web.setValue(false, forKey: "drawsBackground")
    win = NSWindow(contentRect: size, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: testFile != nil)
    win.title = "Ebbwall"; win.backgroundColor = .black; win.contentView = web; win.minSize = NSSize(width: 1100, height: 700); win.collectionBehavior = [.fullScreenPrimary]; win.isReleasedWhenClosed = false
    let html = Bundle.main.url(forResource: "ebbwall4", withExtension: "html") ?? URL(fileURLWithPath: "ebbwall4.html")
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
