import Foundation

enum ArtifactPreviewError: Error, Equatable, LocalizedError {
    case invalidProject
    case notRepository
    case invalidPath
    case artifactNotFound
    case artifactChanged
    case unsupportedArtifact
    case tooManyArtifacts
    case gitFailed(String)

    var errorDescription: String? {
        switch self {
        case .invalidProject: return "The selected project folder is unavailable."
        case .notRepository: return "The selected project must be the root of a Git repository."
        case .invalidPath: return "The artifact path is outside the selected project."
        case .artifactNotFound: return "The artifact is no longer available. Refresh Preview."
        case .artifactChanged: return "The artifact changed after it was listed. Refresh Preview."
        case .unsupportedArtifact: return "This artifact cannot be opened safely by Jarvis Code."
        case .tooManyArtifacts: return "The project has too many changed artifacts to preview safely."
        case .gitFailed(let detail): return detail
        }
    }
}

enum ArtifactKind: String, Equatable {
    case text
    case image
    case pdf
    case unsupported
}

struct ArtifactSummary: Equatable {
    let id: String
    let path: String
    let kind: ArtifactKind
    let mimeType: String
    let byteSize: Int

    var payload: [String: Any] {
        [
            "id": id,
            "path": path,
            "kind": kind.rawValue,
            "mimeType": mimeType,
            "byteSize": byteSize,
        ]
    }
}

struct ArtifactSnapshot: Equatable {
    let projectId: String
    let generatedAt: Double
    let artifacts: [ArtifactSummary]

    var eventPayload: [String: Any] {
        [
            "type": "artifact.snapshot",
            "projectId": projectId,
            "generatedAt": generatedAt,
            "artifacts": artifacts.map(\.payload),
        ]
    }
}

struct ArtifactPreview: Equatable {
    let projectId: String
    let artifactId: String
    let kind: ArtifactKind
    let mimeType: String
    let byteSize: Int
    let truncated: Bool
    let text: String?
    let dataURL: String?

    var eventPayload: [String: Any] {
        var payload: [String: Any] = [
            "type": "artifact.preview",
            "projectId": projectId,
            "artifactId": artifactId,
            "kind": kind.rawValue,
            "mimeType": mimeType,
            "byteSize": byteSize,
            "truncated": truncated,
        ]
        if let text { payload["text"] = text }
        if let dataURL { payload["dataUrl"] = dataURL }
        return payload
    }
}

private struct CatalogEntry {
    let projectId: String
    let rootPath: String
    let summary: ArtifactSummary
}

final class ArtifactPreviewService {
    private let gitReviewService: GitReviewService
    private let maxTextBytes: Int
    private let maxImageBytes: Int
    private let maxArtifacts: Int
    private let nowMilliseconds: () -> Double
    private var catalog: [String: CatalogEntry] = [:]

    init(
        gitReviewService: GitReviewService = GitReviewService(),
        maxTextBytes: Int = 256 * 1024,
        maxImageBytes: Int = 8 * 1024 * 1024,
        maxArtifacts: Int = 500,
        nowMilliseconds: @escaping () -> Double = { Date().timeIntervalSince1970 * 1_000 }
    ) {
        self.gitReviewService = gitReviewService
        self.maxTextBytes = maxTextBytes
        self.maxImageBytes = maxImageBytes
        self.maxArtifacts = maxArtifacts
        self.nowMilliseconds = nowMilliseconds
    }

    func snapshot(projectURL: URL, projectId: String) throws -> ArtifactSnapshot {
        let candidate = projectURL.standardizedFileURL
        let accessed = candidate.startAccessingSecurityScopedResource()
        defer { if accessed { candidate.stopAccessingSecurityScopedResource() } }
        let root = candidate
        let paths = try changedArtifactPaths(root: root, projectId: projectId)
        guard paths.count <= maxArtifacts else { throw ArtifactPreviewError.tooManyArtifacts }
        let artifacts = try paths.map { try summary(root: root, projectId: projectId, path: $0) }
            .sorted { $0.path < $1.path }
        catalog = catalog.filter { _, entry in
            entry.projectId != projectId || entry.rootPath != root.path
        }
        for artifact in artifacts {
            catalog[artifact.id] = CatalogEntry(projectId: projectId, rootPath: root.path, summary: artifact)
        }
        return ArtifactSnapshot(projectId: projectId, generatedAt: nowMilliseconds(), artifacts: artifacts)
    }

    func preview(projectURL: URL, projectId: String, artifactId: String) throws -> ArtifactPreview {
        let (root, artifact, fileURL) = try resolveFreshArtifact(
            projectURL: projectURL,
            projectId: projectId,
            artifactId: artifactId
        )
        let accessed = root.startAccessingSecurityScopedResource()
        defer { if accessed { root.stopAccessingSecurityScopedResource() } }

        switch artifact.kind {
        case .text:
            let read = try boundedRead(fileURL, limit: maxTextBytes)
            guard let text = decodeUTF8(read.data, truncated: read.truncated) else {
                throw ArtifactPreviewError.unsupportedArtifact
            }
            return ArtifactPreview(
                projectId: projectId,
                artifactId: artifact.id,
                kind: artifact.kind,
                mimeType: artifact.mimeType,
                byteSize: artifact.byteSize,
                truncated: read.truncated,
                text: text,
                dataURL: nil
            )
        case .image:
            let read = try boundedRead(fileURL, limit: maxImageBytes)
            guard !read.truncated else {
                return ArtifactPreview(
                    projectId: projectId,
                    artifactId: artifact.id,
                    kind: artifact.kind,
                    mimeType: artifact.mimeType,
                    byteSize: artifact.byteSize,
                    truncated: true,
                    text: nil,
                    dataURL: nil
                )
            }
            return ArtifactPreview(
                projectId: projectId,
                artifactId: artifact.id,
                kind: artifact.kind,
                mimeType: artifact.mimeType,
                byteSize: artifact.byteSize,
                truncated: false,
                text: nil,
                dataURL: "data:\(artifact.mimeType);base64,\(read.data.base64EncodedString())"
            )
        case .pdf, .unsupported:
            return ArtifactPreview(
                projectId: projectId,
                artifactId: artifact.id,
                kind: artifact.kind,
                mimeType: artifact.mimeType,
                byteSize: artifact.byteSize,
                truncated: false,
                text: nil,
                dataURL: nil
            )
        }
    }

    func resolveArtifact(projectURL: URL, projectId: String, artifactId: String) throws -> URL {
        let (root, _, fileURL) = try resolveFreshArtifact(
            projectURL: projectURL,
            projectId: projectId,
            artifactId: artifactId
        )
        let accessed = root.startAccessingSecurityScopedResource()
        defer { if accessed { root.stopAccessingSecurityScopedResource() } }
        let attributes = try FileManager.default.attributesOfItem(atPath: fileURL.path)
        guard attributes[.type] as? FileAttributeType == .typeRegular else {
            throw ArtifactPreviewError.unsupportedArtifact
        }
        return fileURL
    }

    private func resolveFreshArtifact(
        projectURL: URL,
        projectId: String,
        artifactId: String
    ) throws -> (URL, ArtifactSummary, URL) {
        guard let entry = catalog[artifactId], entry.projectId == projectId else {
            throw ArtifactPreviewError.artifactNotFound
        }
        let candidate = projectURL.standardizedFileURL
        guard candidate.path == entry.rootPath else { throw ArtifactPreviewError.artifactNotFound }
        let accessed = candidate.startAccessingSecurityScopedResource()
        defer { if accessed { candidate.stopAccessingSecurityScopedResource() } }
        let root = candidate
        let changedPaths = try changedArtifactPaths(root: root, projectId: projectId)
        guard changedPaths.contains(entry.summary.path) else { throw ArtifactPreviewError.artifactNotFound }
        let current = try summary(root: root, projectId: projectId, path: entry.summary.path)
        guard current.id == artifactId else { throw ArtifactPreviewError.artifactChanged }
        let fileURL = try validatedFileURL(root: root, relativePath: current.path)
        return (root, current, fileURL)
    }

    private func summary(root: URL, projectId: String, path: String) throws -> ArtifactSummary {
        let fileURL = try validatedFileURL(root: root, relativePath: path)
        let attributes = try FileManager.default.attributesOfItem(atPath: fileURL.path)
        guard let type = attributes[.type] as? FileAttributeType else {
            throw ArtifactPreviewError.unsupportedArtifact
        }
        let byteSize = (attributes[.size] as? NSNumber)?.intValue ?? 0
        let classification = classify(path: path, fileType: type)
        let identity: String
        if type == .typeSymbolicLink {
            identity = "symlink:\((try? FileManager.default.destinationOfSymbolicLink(atPath: fileURL.path)) ?? "unknown")"
        } else if type == .typeRegular {
            identity = try contentFingerprint(fileURL)
        } else {
            identity = "unsupported:\(type.rawValue)"
        }
        let id = opaqueIdentifier("\(projectId)\u{0}\(root.path)\u{0}\(path)\u{0}\(identity)")
        return ArtifactSummary(
            id: id,
            path: path,
            kind: classification.kind,
            mimeType: classification.mimeType,
            byteSize: byteSize
        )
    }

    private func classify(path: String, fileType: FileAttributeType) -> (kind: ArtifactKind, mimeType: String) {
        guard fileType == .typeRegular else { return (.unsupported, "application/octet-stream") }
        switch URL(fileURLWithPath: path).pathExtension.lowercased() {
        case "txt", "md", "markdown", "json", "jsonl", "csv", "log", "xml", "svg", "yaml", "yml", "html", "css",
             "js", "jsx", "ts", "tsx", "swift", "py", "rb", "go", "rs", "java", "kt", "sh", "zsh":
            return (.text, "text/plain")
        case "png": return (.image, "image/png")
        case "jpg", "jpeg": return (.image, "image/jpeg")
        case "gif": return (.image, "image/gif")
        case "webp": return (.image, "image/webp")
        case "pdf": return (.pdf, "application/pdf")
        default: return (.unsupported, "application/octet-stream")
        }
    }

    private func changedArtifactPaths(root: URL, projectId: String) throws -> [String] {
        do {
            return try gitReviewService.snapshot(projectURL: root, projectId: projectId).files.compactMap { file in
                file.status == .deleted ? nil : file.path
            }
        } catch GitReviewError.invalidProject {
            throw ArtifactPreviewError.invalidProject
        } catch GitReviewError.notRepository {
            throw ArtifactPreviewError.notRepository
        } catch GitReviewError.invalidPath {
            throw ArtifactPreviewError.invalidPath
        } catch GitReviewError.tooManyFiles {
            throw ArtifactPreviewError.tooManyArtifacts
        } catch GitReviewError.unsupportedFile {
            throw ArtifactPreviewError.unsupportedArtifact
        } catch GitReviewError.gitFailed(let detail) {
            throw ArtifactPreviewError.gitFailed(detail)
        }
    }

    private func validatedFileURL(root: URL, relativePath: String) throws -> URL {
        guard !relativePath.isEmpty, !relativePath.hasPrefix("/") else { throw ArtifactPreviewError.invalidPath }
        let components = relativePath.split(separator: "/", omittingEmptySubsequences: false)
        guard !components.isEmpty,
              components.first != ".git",
              components.allSatisfy({ !$0.isEmpty && $0 != "." && $0 != ".." })
        else { throw ArtifactPreviewError.invalidPath }
        let candidate = root.appendingPathComponent(relativePath).standardizedFileURL
        guard candidate.path.hasPrefix(root.path + "/") else { throw ArtifactPreviewError.invalidPath }
        return candidate
    }

    private func boundedRead(_ fileURL: URL, limit: Int) throws -> (data: Data, truncated: Bool) {
        let handle = try FileHandle(forReadingFrom: fileURL)
        defer { try? handle.close() }
        let data = try handle.read(upToCount: limit + 1) ?? Data()
        return (data.count > limit ? Data(data.prefix(limit)) : data, data.count > limit)
    }

    private func decodeUTF8(_ data: Data, truncated: Bool) -> String? {
        if let text = String(data: data, encoding: .utf8) { return text }
        guard truncated, !data.isEmpty else { return nil }
        for droppedBytes in 1...min(3, data.count) {
            if let text = String(data: data.dropLast(droppedBytes), encoding: .utf8) {
                return text
            }
        }
        return nil
    }

    private func contentFingerprint(_ fileURL: URL) throws -> String {
        let handle = try FileHandle(forReadingFrom: fileURL)
        defer { try? handle.close() }
        var hash: UInt64 = 14_695_981_039_346_656_037
        while true {
            let data = try handle.read(upToCount: 64 * 1024) ?? Data()
            if data.isEmpty { break }
            for byte in data {
                hash ^= UInt64(byte)
                hash &*= 1_099_511_628_211
            }
        }
        return String(hash, radix: 16)
    }

    private func opaqueIdentifier(_ value: String) -> String {
        var hash: UInt64 = 14_695_981_039_346_656_037
        for byte in value.utf8 {
            hash ^= UInt64(byte)
            hash &*= 1_099_511_628_211
        }
        return "artifact-\(String(hash, radix: 16))"
    }

}
