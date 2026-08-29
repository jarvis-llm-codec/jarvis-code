import Foundation

struct GitWorktreeRecord {
    let id: String
    let path: String
    let branch: String?
    let head: String
    let isBare: Bool
    let isDetached: Bool
    let isLocked: Bool
    let lockReason: String?
    let isPrunable: Bool
    let pruneReason: String?
    let isCurrent: Bool
}

struct GitWorktreeSnapshot {
    let projectId: String
    let threadId: String
    let selectedPath: String
    let worktrees: [GitWorktreeRecord]
    let activeRuntime: [String: String]?

    var eventPayload: [String: Any] {
        [
            "type": "orchestration.snapshot",
            "projectId": projectId,
            "threadId": threadId,
            "generatedAt": Date().timeIntervalSince1970,
            "worktrees": worktrees.map { worktree -> [String: Any] in
                let ownsRuntime = activeRuntime?["worktreePath"] == worktree.path && activeRuntime?["threadId"] == threadId
                return [
                    "id": worktree.id,
                    "path": worktree.path,
                    "displayName": URL(fileURLWithPath: worktree.path).lastPathComponent,
                    "head": worktree.head,
                    "branch": worktree.branch as Any? ?? NSNull(),
                    "isDetached": worktree.isDetached,
                    "isBare": worktree.isBare,
                    "isCurrentProject": worktree.isCurrent,
                    "runtimeOwnership": ownsRuntime ? "selected" : "none",
                    "runtimeThreadId": ownsRuntime ? threadId : NSNull(),
                    "lockedReason": worktree.lockReason as Any? ?? NSNull(),
                    "prunableReason": worktree.pruneReason as Any? ?? NSNull(),
                ]
            },
        ]
    }
}

enum GitWorktreeServiceError: Error, LocalizedError {
    case gitFailed(String)
    case invalidOutput

    var errorDescription: String? {
        switch self {
        case .gitFailed(let detail): return detail
        case .invalidOutput: return "Git worktree output was malformed."
        }
    }
}

final class GitWorktreeService {
    func worktrees(projectURL: URL) throws -> [GitWorktreeRecord] {
        let output = try runGit(["worktree", "list", "--porcelain"], at: projectURL)
        let selectedPath = projectURL.standardizedFileURL.path
        return try parse(output: output, selectedPath: selectedPath)
    }

    func parse(output: String, selectedPath: String) throws -> [GitWorktreeRecord] {
        var records: [GitWorktreeRecord] = []
        var current: [String: [String]] = [:]

        func flush() throws {
            guard !current.isEmpty else { return }
            guard let path = current["worktree"]?.first,
                  let head = current["HEAD"]?.first
            else { throw GitWorktreeServiceError.invalidOutput }
            let branch = current["branch"]?.first.map { value in
                value.hasPrefix("refs/heads/") ? String(value.dropFirst("refs/heads/".count)) : value
            }
            let normalizedPath = URL(fileURLWithPath: path).standardizedFileURL.path
            records.append(GitWorktreeRecord(
                id: stableId(path: normalizedPath),
                path: normalizedPath,
                branch: branch,
                head: head,
                isBare: current["bare"] != nil,
                isDetached: current["detached"] != nil || branch == nil,
                isLocked: current["locked"] != nil,
                lockReason: current["locked"]?.first,
                isPrunable: current["prunable"] != nil,
                pruneReason: current["prunable"]?.first,
                isCurrent: normalizedPath == URL(fileURLWithPath: selectedPath).standardizedFileURL.path
            ))
            current.removeAll()
        }

        for line in output.split(separator: "\n", omittingEmptySubsequences: false).map(String.init) {
            if line.isEmpty {
                try flush()
                continue
            }
            let parts = line.split(separator: " ", maxSplits: 1, omittingEmptySubsequences: false)
            let key = String(parts[0])
            let value = parts.count > 1 ? String(parts[1]) : ""
            current[key, default: []].append(value)
        }
        try flush()
        return records
    }

    private func runGit(_ arguments: [String], at directory: URL) throws -> String {
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/git")
        process.arguments = arguments
        process.currentDirectoryURL = directory
        let outputPipe = Pipe()
        let errorPipe = Pipe()
        process.standardOutput = outputPipe
        process.standardError = errorPipe
        try process.run()
        process.waitUntilExit()
        let output = String(data: outputPipe.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) ?? ""
        guard process.terminationStatus == 0 else {
            let error = String(data: errorPipe.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) ?? "Git worktree command failed."
            throw GitWorktreeServiceError.gitFailed(error.trimmingCharacters(in: .whitespacesAndNewlines))
        }
        return output
    }
}

private func stableId(path: String) -> String {
    var hash: UInt64 = 1469598103934665603
    for byte in path.utf8 {
        hash ^= UInt64(byte)
        hash &*= 1099511628211
    }
    return "worktree-" + String(hash, radix: 16)
}
