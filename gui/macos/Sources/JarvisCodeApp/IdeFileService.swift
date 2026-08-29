import Foundation

/// Native IDE file service. The host owns the filesystem; the renderer holds
/// opaque node/document ids only. Reads are bounded, writes are atomic and
/// confined to the project root (traversal/symlink guarded), and "run" maps a
/// file's extension to an interpreter **native-side** — the renderer never
/// composes a shell string (BAN-001). Run happens inside the selected project
/// root only.
final class IdeFileService {
    struct Node { let id: String; let name: String; let isDir: Bool; let path: String; let language: String? }

    // opaque id -> absolute path, per project root.
    private var idToPath: [String: String] = [:]
    private var pathToId: [String: String] = [:]
    private var counter = 0

    private let maxReadBytes = 1_000_000
    private let ignoredDirs: Set<String> = [".git", "node_modules", "dist", "build", ".next", "target", "__pycache__", ".venv", "venv"]

    private func idFor(_ path: String) -> String {
        if let existing = pathToId[path] { return existing }
        counter += 1
        let id = "ide-\(counter)"
        idToPath[id] = path
        pathToId[path] = id
        return id
    }

    // MARK: - Tree

    struct TreeNode { let id: String; let name: String; let kind: String; let language: String?; var children: [TreeNode]? }

    func tree(projectRoot: URL) -> [TreeNode] {
        buildTree(dir: projectRoot, depth: 0)
    }

    private func buildTree(dir: URL, depth: Int) -> [TreeNode] {
        guard depth < 8,
              let entries = try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: [.isDirectoryKey], options: [.skipsHiddenFiles])
        else { return [] }
        let sorted = entries.sorted { a, b in
            let ad = (try? a.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) ?? false
            let bd = (try? b.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) ?? false
            if ad != bd { return ad && !bd }
            return a.lastPathComponent.localizedCaseInsensitiveCompare(b.lastPathComponent) == .orderedAscending
        }
        var nodes: [TreeNode] = []
        for url in sorted {
            let isDir = (try? url.resourceValues(forKeys: [.isDirectoryKey]).isDirectory) ?? false
            let name = url.lastPathComponent
            if isDir && ignoredDirs.contains(name) { continue }
            let id = idFor(url.standardizedFileURL.path)
            if isDir {
                nodes.append(TreeNode(id: id, name: name, kind: "dir", language: nil, children: buildTree(dir: url, depth: depth + 1)))
            } else {
                nodes.append(TreeNode(id: id, name: name, kind: "file", language: Self.language(for: url.pathExtension.lowercased()), children: nil))
            }
        }
        return nodes
    }

    // MARK: - Open (bounded read)

    struct Document { let id: String; let name: String; let language: String; let text: String; let truncated: Bool; let readonly: Bool; let byteSize: Int }

    func open(nodeId: String, projectRoot: URL) -> Document? {
        guard let path = resolvedPath(nodeId, projectRoot: projectRoot) else { return nil }
        let url = URL(fileURLWithPath: path)
        let size = (try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0
        let name = url.lastPathComponent
        let language = Self.language(for: url.pathExtension.lowercased()) ?? "text"
        guard let data = try? Data(contentsOf: url) else {
            return Document(id: idFor(path), name: name, language: language, text: "", truncated: false, readonly: true, byteSize: size)
        }
        let bounded = data.prefix(maxReadBytes)
        guard let text = String(data: bounded, encoding: .utf8) else {
            // Binary / non-UTF8 → readonly metadata, no text.
            return Document(id: idFor(path), name: name, language: language, text: "", truncated: size > maxReadBytes, readonly: true, byteSize: size)
        }
        return Document(id: idFor(path), name: name, language: language, text: text, truncated: size > maxReadBytes, readonly: false, byteSize: size)
    }

    // MARK: - Save (atomic, guarded)

    enum IdeError: Error { case notFound, outsideProject, writeFailed(String) }

    func save(documentId: String, text: String, projectRoot: URL) throws {
        guard let path = idToPath[documentId] else { throw IdeError.notFound }
        try assertInsideProject(path, projectRoot: projectRoot)
        let url = URL(fileURLWithPath: path)
        do {
            try text.data(using: .utf8)?.write(to: url, options: .atomic)
        } catch {
            throw IdeError.writeFailed(error.localizedDescription)
        }
    }

    // MARK: - Run (native decides the interpreter; project-scoped)

    struct RunResult { let output: String; let exitCode: Int; let truncated: Bool }

    /// Map a file to a command and run it inside the project root. Returns nil
    /// when the extension has no known runner (renderer never supplies a command).
    func run(nodeId: String, projectRoot: URL) -> RunResult? {
        guard let path = resolvedPath(nodeId, projectRoot: projectRoot) else { return nil }
        let url = URL(fileURLWithPath: path)
        let ext = url.pathExtension.lowercased()
        let argv: [String]
        switch ext {
        case "py": argv = ["/usr/bin/env", "python3", path]
        case "sh": argv = ["/bin/sh", path]
        case "js": argv = ["/usr/bin/env", "node", path]
        case "ts": argv = ["/usr/bin/env", "npx", "tsx", path]
        default: return nil
        }
        let proc = Process()
        proc.executableURL = URL(fileURLWithPath: argv[0])
        proc.arguments = Array(argv.dropFirst())
        proc.currentDirectoryURL = projectRoot
        let pipe = Pipe()
        proc.standardOutput = pipe
        proc.standardError = pipe
        do { try proc.run() } catch { return RunResult(output: "failed to launch: \(error.localizedDescription)", exitCode: -1, truncated: false) }
        proc.waitUntilExit()
        let data = pipe.fileHandleForReading.readDataToEndOfFile()
        let cap = 200_000
        let truncated = data.count > cap
        let text = String(data: data.prefix(cap), encoding: .utf8) ?? ""
        return RunResult(output: text, exitCode: Int(proc.terminationStatus), truncated: truncated)
    }

    // MARK: - Guards

    private func resolvedPath(_ nodeId: String, projectRoot: URL) -> String? {
        guard let path = idToPath[nodeId] else { return nil }
        return (try? { try assertInsideProject(path, projectRoot: projectRoot); return path }()) ?? nil
    }

    private func assertInsideProject(_ path: String, projectRoot: URL) throws {
        let root = projectRoot.standardizedFileURL.resolvingSymlinksInPath().path
        let resolved = URL(fileURLWithPath: path).standardizedFileURL.resolvingSymlinksInPath().path
        guard resolved == root || resolved.hasPrefix(root + "/") else { throw IdeError.outsideProject }
    }

    static func language(for ext: String) -> String? {
        switch ext {
        case "py": return "python"
        case "ts", "tsx": return "typescript"
        case "js", "jsx", "mjs", "cjs": return "javascript"
        case "json": return "json"
        case "md", "markdown": return "markdown"
        case "sh", "bash", "zsh": return "shell"
        case "rs": return "rust"
        case "go": return "go"
        case "swift": return "swift"
        case "txt", "log", "": return "text"
        case "yaml", "yml": return "yaml"
        case "toml": return "toml"
        case "css": return "css"
        case "html", "htm": return "html"
        default: return "text"
        }
    }
}
