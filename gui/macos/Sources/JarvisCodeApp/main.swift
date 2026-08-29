import AppKit

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate {
    private var window: NSWindow?
    private var hostController: NativeHostController?

    func applicationDidFinishLaunching(_ notification: Notification) {
        guard let rendererURL = RendererLocator.locate() else {
            let alert = NSAlert()
            alert.alertStyle = .critical
            alert.messageText = "Jarvis Code could not load its interface"
            alert.informativeText = "The packaged renderer is missing. Reinstall Jarvis Code or rebuild the app bundle."
            alert.runModal()
            NSApp.terminate(nil)
            return
        }
        let hostController = NativeHostController(rendererURL: rendererURL)
        let window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1180, height: 760),
            styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
            backing: .buffered,
            defer: false
        )
        window.title = "Jarvis Code"
        window.titleVisibility = .hidden
        window.titlebarAppearsTransparent = true
        window.isMovableByWindowBackground = true
        window.minSize = NSSize(width: 760, height: 540)
        window.center()
        window.contentViewController = hostController
        window.delegate = self
        window.makeKeyAndOrderFront(nil)

        self.hostController = hostController
        self.window = window
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationWillTerminate(_ notification: Notification) {
        hostController?.shutdown()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

let application = NSApplication.shared
let delegate = AppDelegate()
application.delegate = delegate
application.setActivationPolicy(.regular)
application.run()
