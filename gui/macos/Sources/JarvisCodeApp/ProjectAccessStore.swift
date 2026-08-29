import Foundation

enum WorkspaceThreadStatus: String, Codable {
    case idle
    case running
    case failed
}

enum WorkspaceThreadRecoveryState: String, Codable {
    case interrupted
}

struct WorkspaceThreadRecovery: Codable, Equatable {
    let state: WorkspaceThreadRecoveryState
    let detail: String?
}

struct WorkspaceProjectSummary: Equatable {
    let id: String
    let path: String
    let name: String
    let available: Bool
    let lastOpenedAt: Int64
}

struct WorkspaceThreadSummary: Equatable {
    let id: String
    let projectId: String
    let title: String
    let sessionId: String?
    let sessionPath: String?
    let approvalPolicy: ApprovalPolicy
    let status: WorkspaceThreadStatus
    let recovery: WorkspaceThreadRecovery?
    let createdAt: Int64
    let updatedAt: Int64
}

struct WorkspaceSnapshot: Equatable {
    let projects: [WorkspaceProjectSummary]
    let threads: [WorkspaceThreadSummary]
    let selectedProjectId: String?
    let selectedThreadId: String?
}

enum WorkspaceStoreError: Error, LocalizedError {
    case projectNotFound
    case threadNotFound
    case invalidBookmark

    var errorDescription: String? {
        switch self {
        case .projectNotFound: return "The selected project is no longer in the workspace."
        case .threadNotFound: return "The selected thread is no longer in the workspace."
        case .invalidBookmark: return "The project authorization bookmark is invalid or stale."
        }
    }
}

private struct StoredProject: Codable {
    var id: String
    var name: String
    var fallbackPath: String
    var bookmark: Data
    var lastOpenedAt: Int64
}

private struct StoredThread: Codable {
    var id: String
    var projectId: String
    var title: String
    var sessionId: String?
    var sessionPath: String?
    var sessionName: String?
    var approvalPolicy: String?
    var status: WorkspaceThreadStatus
    var recovery: WorkspaceThreadRecovery?
    var createdAt: Int64
    var updatedAt: Int64
}

private struct StoredWorkspace: Codable {
    var schemaVersion: Int
    var projects: [StoredProject]
    var threads: [StoredThread]
    var selectedProjectId: String?
    var selectedThreadId: String?

    static let empty = StoredWorkspace(
        schemaVersion: 3,
        projects: [],
        threads: [],
        selectedProjectId: nil,
        selectedThreadId: nil
    )
}

final class WorkspaceStore {
    typealias BookmarkEncoder = (URL) throws -> Data
    typealias BookmarkResolver = (Data) throws -> URL

    private let defaults: UserDefaults
    private let bookmarkEncoder: BookmarkEncoder
    private let bookmarkResolver: BookmarkResolver
    private let nowMilliseconds: () -> Int64
    private let idGenerator: () -> String
    private let storageKey = "jarvis.workspace.v2"
    private let legacyBookmarkKey = "jarvis.selectedProjectBookmark"
    private var workspace: StoredWorkspace

    init(
        defaults: UserDefaults = .standard,
        bookmarkEncoder: @escaping BookmarkEncoder = WorkspaceStore.makeBookmark,
        bookmarkResolver: @escaping BookmarkResolver = WorkspaceStore.resolveBookmark,
        nowMilliseconds: @escaping () -> Int64 = { Int64(Date().timeIntervalSince1970 * 1_000) },
        idGenerator: @escaping () -> String = { UUID().uuidString.lowercased() }
    ) {
        self.defaults = defaults
        self.bookmarkEncoder = bookmarkEncoder
        self.bookmarkResolver = bookmarkResolver
        self.nowMilliseconds = nowMilliseconds
        self.idGenerator = idGenerator
        if let data = defaults.data(forKey: storageKey),
           let decoded = try? JSONDecoder().decode(StoredWorkspace.self, from: data),
           decoded.schemaVersion == 2 || decoded.schemaVersion == 3 {
            workspace = decoded
            workspace.schemaVersion = 3
        } else {
            workspace = .empty
        }
        recoverInterruptedThreads()
        migrateLegacyBookmarkIfNeeded()
        repairSelection()
        normalizeApprovalPolicies()
        save()
    }

    @discardableResult
    func addProject(_ url: URL) throws -> String {
        let standardized = url.standardizedFileURL
        let bookmark = try bookmarkEncoder(standardized)
        let now = nowMilliseconds()

        if let index = workspace.projects.firstIndex(where: { $0.fallbackPath == standardized.path }) {
            workspace.projects[index].bookmark = bookmark
            workspace.projects[index].fallbackPath = standardized.path
            workspace.projects[index].lastOpenedAt = now
            workspace.selectedProjectId = workspace.projects[index].id
            ensureSelectedThread(projectId: workspace.projects[index].id)
            save()
            return workspace.projects[index].id
        }

        let projectId = idGenerator()
        workspace.projects.append(StoredProject(
            id: projectId,
            name: standardized.lastPathComponent,
            fallbackPath: standardized.path,
            bookmark: bookmark,
            lastOpenedAt: now
        ))
        workspace.selectedProjectId = projectId
        _ = createThreadRecord(projectId: projectId, now: now)
        save()
        return projectId
    }

    func snapshot() -> WorkspaceSnapshot {
        let projects = workspace.projects
            .sorted { $0.lastOpenedAt > $1.lastOpenedAt }
            .map { project in
                let resolved = try? bookmarkResolver(project.bookmark).standardizedFileURL
                var isDirectory: ObjCBool = false
                let available = resolved.map {
                    FileManager.default.fileExists(atPath: $0.path, isDirectory: &isDirectory) && isDirectory.boolValue
                } ?? false
                return WorkspaceProjectSummary(
                    id: project.id,
                    path: resolved?.path ?? project.fallbackPath,
                    name: project.name,
                    available: available,
                    lastOpenedAt: project.lastOpenedAt
                )
            }
        let threads = workspace.threads
            .sorted { $0.updatedAt > $1.updatedAt }
            .map(Self.makeThreadSummary)
        return WorkspaceSnapshot(
            projects: projects,
            threads: threads,
            selectedProjectId: workspace.selectedProjectId,
            selectedThreadId: workspace.selectedThreadId
        )
    }

    func resolveProject(projectId: String) throws -> URL? {
        guard let project = workspace.projects.first(where: { $0.id == projectId }) else {
            throw WorkspaceStoreError.projectNotFound
        }
        let url = try bookmarkResolver(project.bookmark).standardizedFileURL
        var isDirectory: ObjCBool = false
        guard FileManager.default.fileExists(atPath: url.path, isDirectory: &isDirectory), isDirectory.boolValue else {
            return nil
        }
        return url
    }

    @discardableResult
    func selectProject(projectId: String) throws -> URL {
        guard let projectIndex = workspace.projects.firstIndex(where: { $0.id == projectId }) else {
            throw WorkspaceStoreError.projectNotFound
        }
        guard let url = try resolveProject(projectId: projectId) else { throw WorkspaceStoreError.invalidBookmark }
        workspace.projects[projectIndex].lastOpenedAt = nowMilliseconds()
        workspace.selectedProjectId = projectId
        ensureSelectedThread(projectId: projectId)
        save()
        return url
    }

    @discardableResult
    func createThread(projectId: String) throws -> WorkspaceThreadSummary {
        guard workspace.projects.contains(where: { $0.id == projectId }) else {
            throw WorkspaceStoreError.projectNotFound
        }
        let thread = createThreadRecord(projectId: projectId, now: nowMilliseconds())
        save()
        return Self.makeThreadSummary(thread)
    }

    @discardableResult
    func selectThread(threadId: String) throws -> WorkspaceThreadSummary {
        guard let thread = workspace.threads.first(where: { $0.id == threadId }) else {
            throw WorkspaceStoreError.threadNotFound
        }
        guard workspace.projects.contains(where: { $0.id == thread.projectId }) else {
            throw WorkspaceStoreError.projectNotFound
        }
        workspace.selectedProjectId = thread.projectId
        workspace.selectedThreadId = thread.id
        if let projectIndex = workspace.projects.firstIndex(where: { $0.id == thread.projectId }) {
            workspace.projects[projectIndex].lastOpenedAt = nowMilliseconds()
        }
        save()
        return Self.makeThreadSummary(thread)
    }

    func selectedThread() -> WorkspaceThreadSummary? {
        guard let selectedThreadId = workspace.selectedThreadId,
              let thread = workspace.threads.first(where: { $0.id == selectedThreadId })
        else { return nil }
        return Self.makeThreadSummary(thread)
    }

    func thread(threadId: String) -> WorkspaceThreadSummary? {
        workspace.threads.first(where: { $0.id == threadId }).map(Self.makeThreadSummary)
    }

    func renameProject(projectId: String, name: String) {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty,
              let index = workspace.projects.firstIndex(where: { $0.id == projectId })
        else { return }
        workspace.projects[index].name = String(trimmed.prefix(80))
        save()
    }

    func removeProject(projectId: String) {
        workspace.projects.removeAll { $0.id == projectId }
        workspace.threads.removeAll { $0.projectId == projectId }
        if workspace.selectedProjectId == projectId {
            workspace.selectedProjectId = nil
            workspace.selectedThreadId = nil
            repairSelection()
        }
        save()
    }

    func updateThreadTitle(threadId: String, title: String) {
        let trimmed = title.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty,
              let index = workspace.threads.firstIndex(where: { $0.id == threadId })
        else { return }
        workspace.threads[index].title = String(trimmed.prefix(80))
        workspace.threads[index].updatedAt = nowMilliseconds()
        save()
    }

    func updateThreadSession(
        threadId: String,
        sessionId: String?,
        sessionPath: String?,
        sessionName: String?
    ) {
        guard let index = workspace.threads.firstIndex(where: { $0.id == threadId }) else { return }
        workspace.threads[index].sessionId = sessionId
        workspace.threads[index].sessionPath = sessionPath
        workspace.threads[index].sessionName = sessionName
        if workspace.threads[index].title == "New thread", let sessionName, !sessionName.isEmpty {
            workspace.threads[index].title = String(sessionName.prefix(80))
        }
        workspace.threads[index].updatedAt = nowMilliseconds()
        save()
    }

    func updateThreadStatus(threadId: String, status: WorkspaceThreadStatus) {
        guard let index = workspace.threads.firstIndex(where: { $0.id == threadId }) else { return }
        workspace.threads[index].status = status
        workspace.threads[index].recovery = status == .failed ? WorkspaceThreadRecovery(state: .interrupted, detail: "Saved session was interrupted.") : nil
        workspace.threads[index].updatedAt = nowMilliseconds()
        save()
    }

    func markThreadCheckpointActive(threadId: String) {
        guard let index = workspace.threads.firstIndex(where: { $0.id == threadId }) else { return }
        workspace.threads[index].recovery = nil
        workspace.threads[index].updatedAt = nowMilliseconds()
        save()
    }

    func markThreadInterrupted(threadId: String, reason: String) {
        guard let index = workspace.threads.firstIndex(where: { $0.id == threadId }) else { return }
        workspace.threads[index].status = .idle
        workspace.threads[index].recovery = WorkspaceThreadRecovery(state: .interrupted, detail: reason)
        workspace.threads[index].updatedAt = nowMilliseconds()
        save()
    }

    func clearThreadRecovery(threadId: String) {
        guard let index = workspace.threads.firstIndex(where: { $0.id == threadId }) else { return }
        workspace.threads[index].recovery = nil
        workspace.threads[index].updatedAt = nowMilliseconds()
        save()
    }

    @discardableResult
    func setApprovalPolicy(projectId: String, threadId: String, policy: ApprovalPolicy) throws -> WorkspaceThreadSummary {
        guard let index = workspace.threads.firstIndex(where: { $0.id == threadId && $0.projectId == projectId }) else {
            throw WorkspaceStoreError.threadNotFound
        }
        workspace.threads[index].approvalPolicy = policy.rawValue
        workspace.threads[index].updatedAt = nowMilliseconds()
        save()
        return Self.makeThreadSummary(workspace.threads[index])
    }

    private func createThreadRecord(projectId: String, now: Int64) -> StoredThread {
        let thread = StoredThread(
            id: idGenerator(),
            projectId: projectId,
            title: "New thread",
            sessionId: nil,
            sessionPath: nil,
            sessionName: nil,
            approvalPolicy: ApprovalPolicy.manual.rawValue,
            status: .idle,
            recovery: nil,
            createdAt: now,
            updatedAt: now
        )
        workspace.threads.append(thread)
        workspace.selectedProjectId = projectId
        workspace.selectedThreadId = thread.id
        return thread
    }

    private func ensureSelectedThread(projectId: String) {
        if let selected = workspace.selectedThreadId,
           workspace.threads.contains(where: { $0.id == selected && $0.projectId == projectId }) {
            return
        }
        if let existing = workspace.threads
            .filter({ $0.projectId == projectId })
            .max(by: { $0.updatedAt < $1.updatedAt }) {
            workspace.selectedThreadId = existing.id
        } else {
            _ = createThreadRecord(projectId: projectId, now: nowMilliseconds())
        }
    }

    private func repairSelection() {
        guard !workspace.projects.isEmpty else {
            workspace.selectedProjectId = nil
            workspace.selectedThreadId = nil
            return
        }
        if !workspace.projects.contains(where: { $0.id == workspace.selectedProjectId }) {
            workspace.selectedProjectId = workspace.projects.max(by: { $0.lastOpenedAt < $1.lastOpenedAt })?.id
        }
        if let selectedProjectId = workspace.selectedProjectId {
            ensureSelectedThread(projectId: selectedProjectId)
        }
    }

    private func recoverInterruptedThreads() {
        for index in workspace.threads.indices where workspace.threads[index].status == .running {
            workspace.threads[index].status = .idle
            workspace.threads[index].recovery = WorkspaceThreadRecovery(state: .interrupted, detail: "Saved session was interrupted.")
            workspace.threads[index].updatedAt = nowMilliseconds()
        }
    }

    private func normalizeApprovalPolicies() {
        for index in workspace.threads.indices {
            workspace.threads[index].approvalPolicy = ApprovalPolicy(
                rawValue: workspace.threads[index].approvalPolicy ?? ""
            )?.rawValue ?? ApprovalPolicy.manual.rawValue
        }
    }

    private func migrateLegacyBookmarkIfNeeded() {
        guard workspace.projects.isEmpty,
              let legacyData = defaults.data(forKey: legacyBookmarkKey),
              let legacyURL = try? bookmarkResolver(legacyData).standardizedFileURL
        else { return }
        var isDirectory: ObjCBool = false
        guard FileManager.default.fileExists(atPath: legacyURL.path, isDirectory: &isDirectory), isDirectory.boolValue else {
            return
        }
        let now = nowMilliseconds()
        let projectId = idGenerator()
        workspace.projects.append(StoredProject(
            id: projectId,
            name: legacyURL.lastPathComponent,
            fallbackPath: legacyURL.path,
            bookmark: legacyData,
            lastOpenedAt: now
        ))
        workspace.selectedProjectId = projectId
        _ = createThreadRecord(projectId: projectId, now: now)
        defaults.removeObject(forKey: legacyBookmarkKey)
    }

    private func save() {
        guard let data = try? JSONEncoder().encode(workspace) else { return }
        defaults.set(data, forKey: storageKey)
    }

    private static func makeThreadSummary(_ thread: StoredThread) -> WorkspaceThreadSummary {
        WorkspaceThreadSummary(
            id: thread.id,
            projectId: thread.projectId,
            title: thread.title,
            sessionId: thread.sessionId,
            sessionPath: thread.sessionPath,
            approvalPolicy: ApprovalPolicy(rawValue: thread.approvalPolicy ?? "") ?? .manual,
            status: thread.status,
            recovery: thread.recovery,
            createdAt: thread.createdAt,
            updatedAt: thread.updatedAt
        )
    }

    private static func makeBookmark(_ url: URL) throws -> Data {
        try url.bookmarkData(options: .withSecurityScope, includingResourceValuesForKeys: nil, relativeTo: nil)
    }

    private static func resolveBookmark(_ data: Data) throws -> URL {
        var stale = false
        let url = try URL(
            resolvingBookmarkData: data,
            options: .withSecurityScope,
            relativeTo: nil,
            bookmarkDataIsStale: &stale
        )
        if stale { throw WorkspaceStoreError.invalidBookmark }
        return url
    }
}
