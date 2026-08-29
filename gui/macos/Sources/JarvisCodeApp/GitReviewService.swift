import Foundation

enum GitReviewError: Error, Equatable, LocalizedError {
    case invalidProject
    case notRepository
    case invalidPath
    case fileNotChanged
    case unsupportedFile
    case tooManyFiles
    case gitFailed(String)

    var errorDescription: String? {
        switch self {
        case .invalidProject: return "The selected project folder is unavailable."
        case .notRepository: return "The selected project must be the root of a Git repository."
        case .invalidPath: return "The requested review path is outside the selected project."
        case .fileNotChanged: return "The requested file is no longer changed. Refresh the review workspace."
        case .unsupportedFile: return "The selected change is not a regular file or symbolic link."
        case .tooManyFiles: return "The working tree has too many changed files to review safely in one snapshot."
        case .gitFailed(let detail): return detail
        }
    }
}

enum GitReviewFileStatus: String, Equatable {
    case modified
    case added
    case deleted
    case untracked
    case conflicted
}

enum GitReviewLineKind: String, Equatable {
    case context
    case addition
    case deletion
}

struct GitReviewLine: Equatable {
    let kind: GitReviewLineKind
    let oldLine: Int?
    let newLine: Int?
    let content: String

    var payload: [String: Any] {
        [
            "kind": kind.rawValue,
            "oldLine": oldLine.map { $0 as Any } ?? NSNull(),
            "newLine": newLine.map { $0 as Any } ?? NSNull(),
            "content": content,
        ]
    }
}

struct GitReviewHunk: Equatable {
    let header: String
    let oldStart: Int
    let oldLines: Int
    let newStart: Int
    let newLines: Int
    var lines: [GitReviewLine]

    var payload: [String: Any] {
        [
            "header": header,
            "oldStart": oldStart,
            "oldLines": oldLines,
            "newStart": newStart,
            "newLines": newLines,
            "lines": lines.map(\.payload),
        ]
    }
}

struct GitReviewFile: Equatable {
    let id: String
    let path: String
    let status: GitReviewFileStatus
    let additions: Int
    let deletions: Int
    let binary: Bool
    let truncated: Bool
    let hunks: [GitReviewHunk]

    var payload: [String: Any] {
        [
            "id": id,
            "path": path,
            "status": status.rawValue,
            "additions": additions,
            "deletions": deletions,
            "binary": binary,
            "truncated": truncated,
            "hunks": hunks.map(\.payload),
        ]
    }
}

struct GitReviewSnapshot: Equatable {
    let projectId: String
    let generatedAt: Double
    let files: [GitReviewFile]

    var eventPayload: [String: Any] {
        [
            "type": "review.snapshot",
            "projectId": projectId,
            "generatedAt": generatedAt,
            "files": files.map(\.payload),
        ]
    }
}

private struct GitStatusEntry {
    let path: String
    let indexStatus: Character
    let worktreeStatus: Character
    let status: GitReviewFileStatus
}

private struct GitCommandResult {
    let output: Data
    let error: String
    let status: Int32
    let truncated: Bool
}

final class GitReviewService {
    private let gitURL: URL
    private let maxDiffBytes: Int
    private let maxStatusBytes: Int
    private let maxChangedFiles: Int
    private let nowMilliseconds: () -> Double

    init(
        gitURL: URL = URL(fileURLWithPath: "/usr/bin/git"),
        maxDiffBytes: Int = 1_500_000,
        maxStatusBytes: Int = 4_000_000,
        maxChangedFiles: Int = 500,
        nowMilliseconds: @escaping () -> Double = { Date().timeIntervalSince1970 * 1_000 }
    ) {
        self.gitURL = gitURL
        self.maxDiffBytes = maxDiffBytes
        self.maxStatusBytes = maxStatusBytes
        self.maxChangedFiles = maxChangedFiles
        self.nowMilliseconds = nowMilliseconds
    }

    func snapshot(projectURL: URL, projectId: String) throws -> GitReviewSnapshot {
        let candidate = projectURL.standardizedFileURL
        let accessed = candidate.startAccessingSecurityScopedResource()
        defer { if accessed { candidate.stopAccessingSecurityScopedResource() } }
        let root = try authorizedRepositoryRoot(candidate)
        let entries = try statusEntries(root: root)
        guard entries.count <= maxChangedFiles else { throw GitReviewError.tooManyFiles }
        let files = try entries.map { try reviewFile(for: $0, root: root) }.sorted { $0.path < $1.path }
        return GitReviewSnapshot(projectId: projectId, generatedAt: nowMilliseconds(), files: files)
    }

    func revert(projectURL: URL, path: String) throws {
        let candidate = projectURL.standardizedFileURL
        let accessed = candidate.startAccessingSecurityScopedResource()
        defer { if accessed { candidate.stopAccessingSecurityScopedResource() } }
        let root = try authorizedRepositoryRoot(candidate)
        let safeURL = try validatedFileURL(root: root, relativePath: path)
        guard let entry = try statusEntries(root: root).first(where: { $0.path == path }) else {
            throw GitReviewError.fileNotChanged
        }

        switch entry.status {
        case .untracked:
            try removeSelectedFile(safeURL)
        case .added:
            _ = try runGit(["reset", "--quiet", "HEAD", "--", path], at: root, outputLimit: maxDiffBytes, allowFailure: true)
            try removeSelectedFile(safeURL)
        case .modified, .deleted, .conflicted:
            _ = try runGit(["reset", "--quiet", "HEAD", "--", path], at: root, outputLimit: maxDiffBytes)
            _ = try runGit(["checkout", "--quiet", "HEAD", "--", path], at: root, outputLimit: maxDiffBytes)
        }
    }

    private func authorizedRepositoryRoot(_ projectURL: URL) throws -> URL {
        let root = projectURL.standardizedFileURL
        var isDirectory: ObjCBool = false
        guard FileManager.default.fileExists(atPath: root.path, isDirectory: &isDirectory), isDirectory.boolValue else {
            throw GitReviewError.invalidProject
        }

        let result = try runGit(["rev-parse", "--show-toplevel"], at: root, outputLimit: 16_384, allowFailure: true)
        guard result.status == 0,
              let topLevel = String(data: result.output, encoding: .utf8)?.trimmingCharacters(in: .whitespacesAndNewlines),
              !topLevel.isEmpty,
              URL(fileURLWithPath: topLevel).standardizedFileURL.path == root.path
        else {
            throw GitReviewError.notRepository
        }
        return root
    }

    private func statusEntries(root: URL) throws -> [GitStatusEntry] {
        let result = try runGit(
            ["-c", "core.quotepath=false", "-c", "status.renames=false", "status", "--porcelain=v1", "-z", "--untracked-files=all"],
            at: root,
            outputLimit: maxStatusBytes
        )
        guard !result.truncated else { throw GitReviewError.tooManyFiles }

        return try result.output.split(separator: 0).map { record in
            guard record.count >= 4,
                  let value = String(data: Data(record), encoding: .utf8)
            else { throw GitReviewError.invalidPath }
            let characters = Array(value)
            guard characters.count >= 4, characters[2] == " " else { throw GitReviewError.invalidPath }
            let path = String(characters.dropFirst(3))
            _ = try validatedFileURL(root: root, relativePath: path)
            let indexStatus = characters[0]
            let worktreeStatus = characters[1]
            return GitStatusEntry(
                path: path,
                indexStatus: indexStatus,
                worktreeStatus: worktreeStatus,
                status: classify(indexStatus: indexStatus, worktreeStatus: worktreeStatus)
            )
        }
    }

    private func classify(indexStatus: Character, worktreeStatus: Character) -> GitReviewFileStatus {
        let pair = String([indexStatus, worktreeStatus])
        if pair == "??" { return .untracked }
        if indexStatus == "U" || worktreeStatus == "U" || ["DD", "AA", "AU", "UA", "DU", "UD"].contains(pair) {
            return .conflicted
        }
        if indexStatus == "D" || worktreeStatus == "D" { return .deleted }
        if indexStatus == "A" { return .added }
        return .modified
    }

    private func reviewFile(for entry: GitStatusEntry, root: URL) throws -> GitReviewFile {
        let content: Data
        let binary: Bool
        let truncated: Bool
        let hunks: [GitReviewHunk]

        if entry.status == .untracked || entry.status == .added {
            let fileURL = try validatedFileURL(root: root, relativePath: entry.path)
            let read = try readSelectedFile(fileURL)
            content = read.data
            binary = read.binary
            truncated = read.truncated
            hunks = binary ? [] : syntheticAddedHunk(read.data)
        } else {
            let result = try runGit(
                ["diff", "--no-ext-diff", "--no-color", "--unified=3", "HEAD", "--", entry.path],
                at: root,
                outputLimit: maxDiffBytes
            )
            content = result.output
            truncated = result.truncated
            let text = String(data: result.output, encoding: .utf8)
            binary = text == nil || result.output.contains(0) || text?.contains("GIT binary patch") == true || text?.contains("Binary files ") == true
            hunks = binary ? [] : parseUnifiedDiff(text ?? "")
        }

        let additions = hunks.reduce(0) { count, hunk in count + hunk.lines.filter { $0.kind == .addition }.count }
        let deletions = hunks.reduce(0) { count, hunk in count + hunk.lines.filter { $0.kind == .deletion }.count }
        return GitReviewFile(
            id: try fingerprint(entry: entry, root: root, displayedContent: content),
            path: entry.path,
            status: entry.status,
            additions: additions,
            deletions: deletions,
            binary: binary,
            truncated: truncated,
            hunks: hunks
        )
    }

    private func readSelectedFile(_ fileURL: URL) throws -> (data: Data, binary: Bool, truncated: Bool) {
        let attributes = try FileManager.default.attributesOfItem(atPath: fileURL.path)
        guard let type = attributes[.type] as? FileAttributeType else { throw GitReviewError.unsupportedFile }
        if type == .typeSymbolicLink { return (Data(), true, false) }
        guard type == .typeRegular else { throw GitReviewError.unsupportedFile }
        let handle = try FileHandle(forReadingFrom: fileURL)
        defer { try? handle.close() }
        let data = try handle.read(upToCount: maxDiffBytes + 1) ?? Data()
        let truncated = data.count > maxDiffBytes
        let bounded = truncated ? Data(data.prefix(maxDiffBytes)) : data
        let binary = bounded.contains(0) || String(data: bounded, encoding: .utf8) == nil
        return (bounded, binary, truncated)
    }

    private func syntheticAddedHunk(_ data: Data) -> [GitReviewHunk] {
        guard let text = String(data: data, encoding: .utf8), !text.isEmpty else { return [] }
        var rawLines = text.split(separator: "\n", omittingEmptySubsequences: false).map(String.init)
        if text.hasSuffix("\n"), rawLines.last == "" { rawLines.removeLast() }
        guard !rawLines.isEmpty else { return [] }
        let lines = rawLines.enumerated().map { index, content in
            GitReviewLine(kind: .addition, oldLine: nil, newLine: index + 1, content: content)
        }
        return [GitReviewHunk(
            header: "@@ -0,0 +1,\(lines.count) @@",
            oldStart: 0,
            oldLines: 0,
            newStart: 1,
            newLines: lines.count,
            lines: lines
        )]
    }

    private func parseUnifiedDiff(_ text: String) -> [GitReviewHunk] {
        let pattern = #"^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@.*$"#
        guard let regex = try? NSRegularExpression(pattern: pattern) else { return [] }
        var hunks: [GitReviewHunk] = []
        var current: GitReviewHunk?
        var oldLine = 0
        var newLine = 0

        for line in text.split(separator: "\n", omittingEmptySubsequences: false).map(String.init) {
            let range = NSRange(line.startIndex..<line.endIndex, in: line)
            if let match = regex.firstMatch(in: line, range: range),
               let oldStart = integerCapture(1, match: match, line: line),
               let newStart = integerCapture(3, match: match, line: line) {
                if let current { hunks.append(current) }
                let oldCount = integerCapture(2, match: match, line: line) ?? 1
                let newCount = integerCapture(4, match: match, line: line) ?? 1
                current = GitReviewHunk(
                    header: line,
                    oldStart: oldStart,
                    oldLines: oldCount,
                    newStart: newStart,
                    newLines: newCount,
                    lines: []
                )
                oldLine = oldStart
                newLine = newStart
                continue
            }
            guard current != nil, let prefix = line.first else { continue }
            let content = String(line.dropFirst())
            switch prefix {
            case " ":
                current?.lines.append(GitReviewLine(kind: .context, oldLine: oldLine, newLine: newLine, content: content))
                oldLine += 1
                newLine += 1
            case "+":
                current?.lines.append(GitReviewLine(kind: .addition, oldLine: nil, newLine: newLine, content: content))
                newLine += 1
            case "-":
                current?.lines.append(GitReviewLine(kind: .deletion, oldLine: oldLine, newLine: nil, content: content))
                oldLine += 1
            default:
                continue
            }
        }
        if let current { hunks.append(current) }
        return hunks
    }

    private func integerCapture(_ index: Int, match: NSTextCheckingResult, line: String) -> Int? {
        let range = match.range(at: index)
        guard range.location != NSNotFound, let swiftRange = Range(range, in: line) else { return nil }
        return Int(line[swiftRange])
    }

    private func validatedFileURL(root: URL, relativePath: String) throws -> URL {
        guard !relativePath.isEmpty, !relativePath.hasPrefix("/") else { throw GitReviewError.invalidPath }
        let components = relativePath.split(separator: "/", omittingEmptySubsequences: false)
        guard !components.isEmpty,
              components.first != ".git",
              components.allSatisfy({ !$0.isEmpty && $0 != "." && $0 != ".." })
        else { throw GitReviewError.invalidPath }
        let candidate = root.appendingPathComponent(relativePath).standardizedFileURL
        guard candidate.path.hasPrefix(root.path + "/") else { throw GitReviewError.invalidPath }
        return candidate
    }

    private func removeSelectedFile(_ fileURL: URL) throws {
        let attributes = try FileManager.default.attributesOfItem(atPath: fileURL.path)
        guard let type = attributes[.type] as? FileAttributeType,
              type == .typeRegular || type == .typeSymbolicLink
        else { throw GitReviewError.unsupportedFile }
        try FileManager.default.removeItem(at: fileURL)
    }

    private func fingerprint(entry: GitStatusEntry, root: URL, displayedContent: Data) throws -> String {
        let indexIdentity = try runGit(
            ["ls-files", "--stage", "--", entry.path],
            at: root,
            outputLimit: 64_000,
            allowFailure: true
        ).output
        let worktreeIdentity = try runGit(
            ["hash-object", "--no-filters", "--", entry.path],
            at: root,
            outputLimit: 256,
            allowFailure: true
        ).output
        var bytes = Data("\(entry.path)\u{0}\(entry.status.rawValue)\u{0}\(entry.indexStatus)\(entry.worktreeStatus)\u{0}".utf8)
        bytes.append(indexIdentity)
        bytes.append(0)
        bytes.append(worktreeIdentity)
        bytes.append(0)
        bytes.append(displayedContent)

        var hash: UInt64 = 14_695_981_039_346_656_037
        for byte in bytes {
            hash ^= UInt64(byte)
            hash &*= 1_099_511_628_211
        }
        return String(format: "%016llx", hash)
    }

    private func runGit(
        _ arguments: [String],
        at directory: URL,
        outputLimit: Int,
        allowFailure: Bool = false
    ) throws -> GitCommandResult {
        let temporaryRoot = FileManager.default.temporaryDirectory
            .appendingPathComponent("jarvis-git-review-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: temporaryRoot, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: temporaryRoot) }
        let outputURL = temporaryRoot.appendingPathComponent("stdout")
        let errorURL = temporaryRoot.appendingPathComponent("stderr")
        FileManager.default.createFile(atPath: outputURL.path, contents: nil)
        FileManager.default.createFile(atPath: errorURL.path, contents: nil)
        let outputHandle = try FileHandle(forWritingTo: outputURL)
        let errorHandle = try FileHandle(forWritingTo: errorURL)
        defer {
            try? outputHandle.close()
            try? errorHandle.close()
        }

        let process = Process()
        process.executableURL = gitURL
        process.arguments = arguments
        process.currentDirectoryURL = directory
        process.environment = ProcessInfo.processInfo.environment.merging(["LC_ALL": "C"]) { _, new in new }
        process.standardOutput = outputHandle
        process.standardError = errorHandle
        try process.run()
        process.waitUntilExit()
        try outputHandle.synchronize()
        try errorHandle.synchronize()

        let outputReader = try FileHandle(forReadingFrom: outputURL)
        defer { try? outputReader.close() }
        let output = try outputReader.read(upToCount: outputLimit + 1) ?? Data()
        let truncated = output.count > outputLimit
        let boundedOutput = truncated ? Data(output.prefix(outputLimit)) : output
        let errorData = (try? Data(contentsOf: errorURL)) ?? Data()
        let error = String(data: errorData, encoding: .utf8)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? "Git command failed."
        let result = GitCommandResult(output: boundedOutput, error: error, status: process.terminationStatus, truncated: truncated)
        if result.status != 0 && !allowFailure {
            throw GitReviewError.gitFailed(result.error.isEmpty ? "Git command failed." : result.error)
        }
        return result
    }
}
