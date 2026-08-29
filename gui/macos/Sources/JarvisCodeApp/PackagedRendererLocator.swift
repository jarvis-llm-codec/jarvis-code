import Foundation

enum PackagedRendererLocator {
    private static let resourceBundleName = "JarvisCodeDesktop_JarvisCodeApp.bundle"

    static func locate(in resourceRoot: URL?) -> URL? {
        guard let resourceRoot else { return nil }
        let index = resourceRoot
            .appendingPathComponent(resourceBundleName, isDirectory: true)
            .appendingPathComponent("renderer/index.html")
        return FileManager.default.fileExists(atPath: index.path) ? index : nil
    }
}
