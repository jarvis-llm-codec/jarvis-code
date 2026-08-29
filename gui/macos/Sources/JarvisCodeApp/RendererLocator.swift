import Foundation

enum RendererLocator {
    static func locate() -> URL? {
        if let packaged = PackagedRendererLocator.locate(in: Bundle.main.resourceURL) {
            return packaged
        }

        if let bundled = Bundle.module.url(forResource: "index", withExtension: "html", subdirectory: "renderer") {
            return bundled
        }

        if let override = ProcessInfo.processInfo.environment["JARVIS_RENDERER_DIR"] {
            let index = URL(fileURLWithPath: override, isDirectory: true).appendingPathComponent("index.html")
            if FileManager.default.fileExists(atPath: index.path) { return index }
        }

        var candidate = URL(fileURLWithPath: FileManager.default.currentDirectoryPath, isDirectory: true)
        for _ in 0..<6 {
            let index = candidate.appendingPathComponent("dist/renderer/index.html")
            if FileManager.default.fileExists(atPath: index.path) { return index }
            candidate.deleteLastPathComponent()
        }
        return nil
    }
}
