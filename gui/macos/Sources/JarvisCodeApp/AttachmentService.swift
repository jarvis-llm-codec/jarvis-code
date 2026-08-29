import AppKit
import Foundation

/// Native file-attachment service.
///
/// Owns the file dialog (NSOpenPanel) and the filesystem. Mints an opaque id
/// per picked file and keeps the id -> URL map native-side; the renderer only
/// ever receives `{id, name, kind, mimeType, byteSize, path?}` and references
/// files by id. Prompts carry `attachmentIds`, which the runtime resolves back
/// to bytes here (never in the renderer). Mirrors the artifact opaque-id rule.
final class AttachmentService {
    struct Attachment {
        let id: String
        let name: String
        let kind: String
        let mimeType: String
        let byteSize: Int
        let path: String
        let url: URL
    }

    private var attachments: [Attachment] = []

    var current: [Attachment] { attachments }

    /// Present the open panel (multi-select) and append the chosen files.
    /// Returns the full current list. Must run on the main thread (AppKit).
    @discardableResult
    func pick() -> [Attachment] {
        let panel = NSOpenPanel()
        panel.canChooseFiles = true
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = true
        panel.resolvesAliases = true
        guard panel.runModal() == .OK else { return attachments }
        for url in panel.urls {
            let values = try? url.resourceValues(forKeys: [.fileSizeKey])
            let size = values?.fileSize ?? 0
            let ext = url.pathExtension.lowercased()
            attachments.append(
                Attachment(
                    id: "att-\(UUID().uuidString.prefix(8))",
                    name: url.lastPathComponent,
                    kind: Self.kind(for: ext),
                    mimeType: Self.mimeType(for: ext),
                    byteSize: size,
                    path: url.path,
                    url: url
                )
            )
        }
        return attachments
    }

    @discardableResult
    func remove(id: String) -> [Attachment] {
        attachments.removeAll { $0.id == id }
        return attachments
    }

    @discardableResult
    func clear() -> [Attachment] {
        attachments.removeAll()
        return attachments
    }

    /// Resolve attachment ids back to file URLs (for the runtime to read bytes).
    func urls(for ids: [String]) -> [URL] {
        ids.compactMap { id in attachments.first(where: { $0.id == id })?.url }
    }

    static func kind(for ext: String) -> String {
        switch ext {
        case "png", "jpg", "jpeg", "gif", "webp", "bmp", "heic": return "image"
        case "pdf": return "pdf"
        case "txt", "md", "rtf": return "text"
        case "swift", "ts", "tsx", "js", "jsx", "py", "rs", "go", "java", "c", "cpp", "h", "json", "yaml", "yml", "toml": return "code"
        default: return "file"
        }
    }

    static func mimeType(for ext: String) -> String {
        switch ext {
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "gif": return "image/gif"
        case "webp": return "image/webp"
        case "pdf": return "application/pdf"
        case "txt", "md": return "text/plain"
        case "json": return "application/json"
        default: return "application/octet-stream"
        }
    }
}
