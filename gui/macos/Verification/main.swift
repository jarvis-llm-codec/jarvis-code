import Darwin
import Foundation

private enum ProbeFailure: Error, CustomStringConvertible {
    case assertion(String)
    var description: String {
        switch self { case .assertion(let message): return message }
    }
}

private func require(_ condition: @autoclosure () -> Bool, _ message: String) throws {
    guard condition() else { throw ProbeFailure.assertion(message) }
}

private func waitUntil(timeout: TimeInterval = 2, _ condition: () -> Bool) -> Bool {
    let deadline = Date().addingTimeInterval(timeout)
    while Date() < deadline {
        if condition() { return true }
        RunLoop.current.run(until: Date().addingTimeInterval(0.01))
    }
    return condition()
}

private func runGit(_ arguments: [String], at directory: URL) throws {
    let process = Process()
    process.executableURL = URL(fileURLWithPath: "/usr/bin/git")
    process.arguments = arguments
    process.currentDirectoryURL = directory
    let errorPipe = Pipe()
    process.standardOutput = Pipe()
    process.standardError = errorPipe
    try process.run()
    process.waitUntilExit()
    guard process.terminationStatus == 0 else {
        let detail = String(data: errorPipe.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) ?? "Unknown Git error"
        throw ProbeFailure.assertion("Git fixture command failed: \(detail)")
    }
}

do {
    let rendererFixtureRoot = FileManager.default.temporaryDirectory
        .appendingPathComponent("jarvis-renderer-locator-\(UUID().uuidString)", isDirectory: true)
    let packagedRenderer = rendererFixtureRoot
        .appendingPathComponent("JarvisCodeDesktop_JarvisCodeApp.bundle/renderer", isDirectory: true)
    try FileManager.default.createDirectory(at: packagedRenderer, withIntermediateDirectories: true)
    let packagedIndex = packagedRenderer.appendingPathComponent("index.html")
    try "<!doctype html>".write(to: packagedIndex, atomically: true, encoding: .utf8)
    defer { try? FileManager.default.removeItem(at: rendererFixtureRoot) }
    try require(
        PackagedRendererLocator.locate(in: rendererFixtureRoot) == packagedIndex,
        "renderer locator did not prefer the packaged app resource bundle"
    )

    let command = try HostCommandDecoder.decode([
        "id": "command-1",
        "contractVersion": 10,
        "type": "runtime.start",
        "projectPath": "/tmp/project",
        "threadId": "thread-1",
    ])
    try require(command.type == .runtimeStart, "runtime start command type was not decoded")
    try require(command.threadId == "thread-1", "runtime thread scope was not decoded")

    let steeringPromptCommand = try HostCommandDecoder.decode([
        "id": "command-prompt-steer",
        "contractVersion": 10,
        "type": "runtime.prompt",
        "text": "Prioritize the failing test",
        "delivery": "steer",
    ])
    try require(steeringPromptCommand.delivery == .steer,
                "runtime prompt delivery was not decoded")

    do {
        _ = try HostCommandDecoder.decode([
            "id": "command-prompt-invalid-delivery",
            "contractVersion": 10,
            "type": "runtime.prompt",
            "text": "Keep going",
            "delivery": "defer",
        ])
        throw ProbeFailure.assertion("runtime prompt accepted an unknown delivery mode")
    } catch HostCommandValidationError.invalidField("delivery") {
        // Expected.
    }

    do {
        _ = try HostCommandDecoder.decode([
            "id": "command-2",
            "contractVersion": 1,
            "type": "runtime.abort",
        ])
        throw ProbeFailure.assertion("obsolete contract version was accepted")
    } catch HostCommandValidationError.unsupportedVersion(1) {
        // Expected.
    }

    do {
        _ = try HostCommandDecoder.decode([
            "id": "command-3",
            "contractVersion": 10,
            "type": "runtime.start",
            "projectPath": "/tmp/project",
        ])
        throw ProbeFailure.assertion("runtime start without a thread id was accepted")
    } catch HostCommandValidationError.missingField("threadId") {
        // Expected.
    }

    let newSessionCommand = try HostCommandDecoder.decode([
        "id": "command-new-session",
        "contractVersion": 10,
        "type": "runtime.newSession",
        "projectId": "project-1",
        "threadId": "thread-1",
    ])
    try require(newSessionCommand.type == .runtimeNewSession && newSessionCommand.projectId == "project-1" &&
                newSessionCommand.threadId == "thread-1",
                "runtime new session command was not decoded")

    do {
        _ = try HostCommandDecoder.decode([
            "id": "command-new-session-invalid",
            "contractVersion": 10,
            "type": "runtime.newSession",
            "projectId": "project-1",
        ])
        throw ProbeFailure.assertion("runtime new session without thread scope was accepted")
    } catch HostCommandValidationError.missingField("threadId") {
        // Expected.
    }

    let forkMessagesCommand = try HostCommandDecoder.decode([
        "id": "command-fork-messages",
        "contractVersion": 10,
        "type": "runtime.forkMessages",
        "projectId": "project-1",
        "threadId": "thread-1",
    ])
    try require(forkMessagesCommand.type == .runtimeForkMessages && forkMessagesCommand.projectId == "project-1" &&
                forkMessagesCommand.threadId == "thread-1",
                "runtime fork-message index command was not decoded")

    do {
        _ = try HostCommandDecoder.decode([
            "id": "command-fork-messages-invalid",
            "contractVersion": 10,
            "type": "runtime.forkMessages",
            "projectId": "project-1",
        ])
        throw ProbeFailure.assertion("runtime fork-message index without thread scope was accepted")
    } catch HostCommandValidationError.missingField("threadId") {
        // Expected.
    }

    let cloneCommand = try HostCommandDecoder.decode([
        "id": "command-clone",
        "contractVersion": 10,
        "type": "runtime.clone",
        "projectId": "project-1",
        "threadId": "thread-1",
    ])
    try require(cloneCommand.type == .runtimeClone && cloneCommand.projectId == "project-1" &&
                cloneCommand.threadId == "thread-1",
                "runtime clone command was not decoded")

    do {
        _ = try HostCommandDecoder.decode([
            "id": "command-clone-invalid",
            "contractVersion": 10,
            "type": "runtime.clone",
            "projectId": "project-1",
        ])
        throw ProbeFailure.assertion("runtime clone without thread scope was accepted")
    } catch HostCommandValidationError.missingField("threadId") {
        // Expected.
    }

    let settingsRefreshCommand = try HostCommandDecoder.decode([
        "id": "command-settings-refresh",
        "contractVersion": 10,
        "type": "runtime.settings.refresh",
        "projectId": "project-1",
        "threadId": "thread-1",
    ])
    try require(settingsRefreshCommand.type == .runtimeSettingsRefresh, "runtime settings refresh was not decoded")

    let lastAssistantTextRefreshCommand = try HostCommandDecoder.decode([
        "id": "command-last-assistant-text-refresh",
        "contractVersion": 10,
        "type": "runtime.lastAssistantText.refresh",
        "projectId": "project-1",
        "threadId": "thread-1",
    ])
    try require(lastAssistantTextRefreshCommand.type == .runtimeLastAssistantTextRefresh,
                "runtime last assistant text refresh was not decoded")

    do {
        _ = try HostCommandDecoder.decode([
            "id": "command-last-assistant-text-refresh-invalid",
            "contractVersion": 10,
            "type": "runtime.lastAssistantText.refresh",
            "projectId": "project-1",
        ])
        throw ProbeFailure.assertion("runtime last assistant text refresh without thread scope was accepted")
    } catch HostCommandValidationError.missingField("threadId") {
        // Expected.
    }

    let orchestrationRefreshCommand = try HostCommandDecoder.decode([
        "id": "command-orchestration-refresh",
        "contractVersion": 10,
        "type": "orchestration.refresh",
        "projectId": "project-1",
        "threadId": "thread-1",
    ])
    try require(orchestrationRefreshCommand.type == .orchestrationRefresh,
                "orchestration refresh was not decoded")

    let parsedWorktrees = try GitWorktreeService().parse(
        output: """
        worktree /tmp/repo
        HEAD 0123456789abcdef
        branch refs/heads/main

        worktree /tmp/repo-linked
        HEAD abcdef0123456789
        detached
        locked maintenance window
        prunable gitdir file points to missing location

        """,
        selectedPath: "/tmp/repo"
    )
    try require(parsedWorktrees.count == 2, "worktree parser did not return two records")
    try require(parsedWorktrees[0].branch == "main" && parsedWorktrees[0].isCurrent,
                "worktree parser did not preserve branch/current state")
    try require(parsedWorktrees[1].isDetached && parsedWorktrees[1].isLocked && parsedWorktrees[1].isPrunable,
                "worktree parser did not preserve detached/locked/prunable state")

    let settingsModelCommand = try HostCommandDecoder.decode([
        "id": "command-settings-model",
        "contractVersion": 10,
        "type": "runtime.settings.setModel",
        "projectId": "project-1",
        "threadId": "thread-1",
        "provider": "anthropic",
        "modelId": "claude-opus",
    ])
    try require(settingsModelCommand.type == .runtimeSettingsSetModel && settingsModelCommand.provider == "anthropic",
                "runtime model mutation was not decoded")

    let cycleThinkingCommand = try HostCommandDecoder.decode([
        "id": "command-settings-cycle-thinking",
        "contractVersion": 10,
        "type": "runtime.settings.cycleThinkingLevel",
        "projectId": "project-1",
        "threadId": "thread-1",
    ])
    try require(cycleThinkingCommand.type == .runtimeSettingsCycleThinkingLevel && cycleThinkingCommand.threadId == "thread-1",
                "runtime thinking-level cycle command was not decoded")

    let settingsThinkingCommand = try HostCommandDecoder.decode([
        "id": "command-settings-thinking",
        "contractVersion": 10,
        "type": "runtime.settings.setThinkingLevel",
        "projectId": "project-1",
        "threadId": "thread-1",
        "level": "high",
    ])
    try require(settingsThinkingCommand.type == .runtimeSettingsSetThinkingLevel && settingsThinkingCommand.thinkingLevel == .high,
                "runtime thinking-level mutation was not decoded")

    let steeringModeCommand = try HostCommandDecoder.decode([
        "id": "command-steering-mode",
        "contractVersion": 10,
        "type": "runtime.queue.setSteeringMode",
        "projectId": "project-1",
        "threadId": "thread-1",
        "mode": "one-at-a-time",
    ])
    try require(steeringModeCommand.type == .runtimeQueueSetSteeringMode && steeringModeCommand.queueMode == .oneAtATime,
                "runtime steering mode mutation was not decoded")

    let exportLogCommand = try HostCommandDecoder.decode([
        "id": "command-log-export",
        "contractVersion": 10,
        "type": "runtime.exportLog",
        "projectId": "project-1",
        "threadId": "thread-1",
    ])
    try require(exportLogCommand.type == .runtimeExportLog && exportLogCommand.projectId == "project-1",
                "runtime export log command was not decoded")

    let exportHtmlCommand = try HostCommandDecoder.decode([
        "id": "command-html-export",
        "contractVersion": 10,
        "type": "runtime.exportHtml",
        "projectId": "project-1",
        "threadId": "thread-1",
    ])
    try require(exportHtmlCommand.type == .runtimeExportHtml && exportHtmlCommand.threadId == "thread-1",
                "runtime HTML export command was not decoded")

    do {
        _ = try HostCommandDecoder.decode([
            "id": "command-html-export-path",
            "contractVersion": 10,
            "type": "runtime.exportHtml",
            "projectId": "project-1",
            "threadId": "thread-1",
            "path": "/tmp/renderer-chosen.html",
        ])
        throw ProbeFailure.assertion("renderer-supplied HTML export path was accepted")
    } catch HostCommandValidationError.invalidField("path") {
        // Expected.
    }

    do {
        _ = try HostCommandDecoder.decode([
            "id": "command-log-export-invalid",
            "contractVersion": 10,
            "type": "runtime.exportLog",
            "projectId": "project-1",
        ])
        throw ProbeFailure.assertion("runtime log export without thread id was accepted")
    } catch HostCommandValidationError.missingField("threadId") {
        // Expected.
    }

    do {
        _ = try HostCommandDecoder.decode([
            "id": "command-settings-invalid",
            "contractVersion": 10,
            "type": "runtime.settings.setThinkingLevel",
            "projectId": "project-1",
            "threadId": "thread-1",
            "level": "extreme",
        ])
        throw ProbeFailure.assertion("invalid runtime thinking level was accepted")
    } catch HostCommandValidationError.invalidField("level") {
        // Expected.
    }

    let runtimeProjectPath = "/tmp/project"
    let runtimeThreadId = "thread-1"
    let archive = RuntimeLogArchive(
        exportedAt: 1_720_000_000_500,
        projectPath: runtimeProjectPath,
        threadId: runtimeThreadId,
        entries: [
            RuntimeLogEntry(
                sequence: 1,
                timestamp: 1_720_000_000_100,
                category: "stdout",
                event: "line",
                detail: "authorization: bearer secret-token token=abc123",
                payload: [
                    "rawPrompt": "Please show secrets",
                    "token": "abc123",
                    "visible": "safe",
                    "nested": ["bookmark": "security-scoped-bookmark", "path": "/tmp/project"],
                ]
            ),
            RuntimeLogEntry(
                sequence: 2,
                timestamp: 1_720_000_000_200,
                category: "approval",
                event: "requested",
                detail: "password=letmein",
                payload: ["credentials": ["secret": "hunter2"], "message": "keep this visible"]
            ),
        ]
    )
    let archiveObject = try JSONSerialization.jsonObject(with: archive.jsonData()) as? [String: Any]
    let archiveEntries = archiveObject?["entries"] as? [[String: Any]]
    let firstEntry = archiveEntries?.first
    let secondEntry = archiveEntries?.dropFirst().first
    let firstPayload = firstEntry?["payload"] as? [String: Any]
    let nestedPayload = firstPayload?["nested"] as? [String: Any]
    let secondPayload = secondEntry?["payload"] as? [String: Any]
    let credentialsPayload = secondPayload?["credentials"] as? [String: Any]
    try require(archiveObject?["schemaVersion"] as? Int == 1, "runtime log archive schema version was incorrect")
    try require(archiveObject?["projectPath"] as? String == runtimeProjectPath, "runtime log archive project path was incorrect")
    try require(archiveObject?["threadId"] as? String == runtimeThreadId, "runtime log archive thread id was incorrect")
    try require(archiveEntries?.count == 2, "runtime log archive did not preserve entry order")
    try require((firstEntry?["detail"] as? String)?.contains("[redacted]") == true,
                "runtime log archive did not redact sensitive stdout detail")
    try require(firstPayload?["rawPrompt"] as? String == "[redacted]",
                "runtime log archive did not redact raw prompt payload")
    try require(firstPayload?["token"] as? String == "[redacted]",
                "runtime log archive did not redact token payload")
    try require(nestedPayload?["bookmark"] as? String == "[redacted]",
                "runtime log archive did not redact bookmark payload")
    try require(credentialsPayload?["secret"] as? String == "[redacted]",
                "runtime log archive did not redact nested credential secret")
    try require((secondEntry?["detail"] as? String) == "password=[redacted]",
                "runtime log archive did not redact approval detail")

    let projectedSettings = try RuntimeSettingsProjector.project(
        state: [
            "model": ["provider": "anthropic", "id": "claude-opus", "name": "Opus", "reasoning": true],
            "thinkingLevel": "high",
        ],
        models: [
            [
                "provider": "anthropic", "id": "claude-opus", "name": "Opus", "reasoning": true,
                "thinkingLevelMap": ["off": "off", "minimal": NSNull(), "low": "low", "medium": "medium", "high": "high", "xhigh": "xhigh"],
            ],
            ["provider": "local", "id": "plain", "name": "Plain", "reasoning": false],
            ["provider": "anthropic", "id": "claude-opus", "name": "Duplicate", "reasoning": true],
        ]
    )
    try require(projectedSettings.currentModel?.provider == "anthropic" && projectedSettings.thinkingLevel == .high,
                "current runtime settings were not projected")
    try require(projectedSettings.availableModels.count == 2, "runtime model catalog was not de-duplicated")
    try require(projectedSettings.availableModels[0].supportedThinkingLevels == [.off, .low, .medium, .high, .xhigh],
                "reasoning model thinking levels did not honor explicit null and xhigh support")
    try require(projectedSettings.availableModels[1].supportedThinkingLevels == [.off],
                "non-reasoning model exposed unsupported thinking effort")

    do {
        _ = try RuntimeSettingsProjector.project(
            state: ["model": ["provider": "anthropic", "id": "claude-opus", "name": "Opus", "reasoning": true]],
            models: []
        )
        throw ProbeFailure.assertion("runtime settings accepted state without an authoritative thinking level")
    } catch RuntimeSettingsProjectionError.malformedState {
        // Expected.
    }
    do {
        _ = try RuntimeSettingsProjector.project(
            state: [
                "model": ["provider": "anthropic", "id": "claude-opus", "name": "Opus"],
                "thinkingLevel": "high",
            ],
            models: []
        )
        throw ProbeFailure.assertion("runtime settings accepted a current model without reasoning metadata")
    } catch RuntimeSettingsProjectionError.malformedState {
        // Expected.
    }

    try require(runtimeSettingsScopeMatches(
        selectedProjectId: "project-1",
        storedSelectedThreadId: "thread-1",
        controllerSelectedThreadId: "thread-1",
        requestedProjectId: "project-1",
        requestedThreadId: "thread-1",
        runtimeOwnsScope: true
    ), "exact selected runtime settings scope was rejected")
    try require(!runtimeSettingsScopeMatches(
        selectedProjectId: "project-other",
        storedSelectedThreadId: "thread-1",
        controllerSelectedThreadId: "thread-1",
        requestedProjectId: "project-1",
        requestedThreadId: "thread-1",
        runtimeOwnsScope: true
    ), "cross-project runtime settings scope was accepted")
    try require(!runtimeSettingsScopeMatches(
        selectedProjectId: "project-1",
        storedSelectedThreadId: "thread-other",
        controllerSelectedThreadId: "thread-1",
        requestedProjectId: "project-1",
        requestedThreadId: "thread-1",
        runtimeOwnsScope: true
    ), "stale stored-thread runtime settings scope was accepted")
    try require(!runtimeSettingsScopeMatches(
        selectedProjectId: "project-1",
        storedSelectedThreadId: "thread-1",
        controllerSelectedThreadId: "thread-1",
        requestedProjectId: "project-1",
        requestedThreadId: "thread-1",
        runtimeOwnsScope: false
    ), "runtime settings scope without process ownership was accepted")

    let projectCommand = try HostCommandDecoder.decode([
        "id": "command-4",
        "contractVersion": 10,
        "type": "project.select",
        "projectId": "project-1",
    ])
    try require(projectCommand.projectId == "project-1", "project identifier was not decoded")

    let extensionCommand = try HostCommandDecoder.decode([
        "id": "command-5",
        "contractVersion": 10,
        "type": "runtime.respondToExtension",
        "requestId": "request-1",
        "response": ["kind": "select", "value": "safe"],
    ])
    try require(extensionCommand.response?.kind == .select, "extension selection was not decoded")

    let policyCommand = try HostCommandDecoder.decode([
        "id": "command-policy",
        "contractVersion": 10,
        "type": "thread.setApprovalPolicy",
        "projectId": "project-1",
        "threadId": "thread-1",
        "policy": "auto",
    ])
    try require(policyCommand.policy == .auto, "approval policy was not decoded")
    try require(
        approvalPolicyScopeMatches(
            selectedProjectId: "project-1",
            storedSelectedThreadId: "thread-1",
            controllerSelectedThreadId: "thread-1",
            requestedProjectId: "project-1",
            requestedThreadId: "thread-1"
        ),
        "exact selected approval policy scope was rejected"
    )
    try require(
        !approvalPolicyScopeMatches(
            selectedProjectId: "project-other",
            storedSelectedThreadId: "thread-1",
            controllerSelectedThreadId: "thread-1",
            requestedProjectId: "project-1",
            requestedThreadId: "thread-1"
        ),
        "mismatched selected project approval scope was accepted"
    )
    try require(
        !approvalPolicyScopeMatches(
            selectedProjectId: "project-1",
            storedSelectedThreadId: "thread-other",
            controllerSelectedThreadId: "thread-1",
            requestedProjectId: "project-1",
            requestedThreadId: "thread-1"
        ),
        "mismatched stored selected thread approval scope was accepted"
    )
    try require(
        !approvalPolicyScopeMatches(
            selectedProjectId: "project-1",
            storedSelectedThreadId: "thread-1",
            controllerSelectedThreadId: "thread-other",
            requestedProjectId: "project-1",
            requestedThreadId: "thread-1"
        ),
        "mismatched controller selected thread approval scope was accepted"
    )

    do {
        _ = try HostCommandDecoder.decode([
            "id": "command-policy-missing",
            "contractVersion": 10,
            "type": "thread.setApprovalPolicy",
            "projectId": "project-1",
            "threadId": "thread-1",
        ])
        throw ProbeFailure.assertion("approval policy command without a policy was accepted")
    } catch HostCommandValidationError.missingField("policy") {
        // Expected.
    }

    do {
        _ = try HostCommandDecoder.decode([
            "id": "command-policy-invalid",
            "contractVersion": 10,
            "type": "thread.setApprovalPolicy",
            "projectId": "project-1",
            "threadId": "thread-1",
            "policy": "always",
        ])
        throw ProbeFailure.assertion("approval policy command with an invalid policy was accepted")
    } catch HostCommandValidationError.invalidField("policy") {
        // Expected.
    }

    let reviewCommand = try HostCommandDecoder.decode([
        "id": "command-6",
        "contractVersion": 10,
        "type": "review.revert",
        "projectId": "project-1",
        "path": "src/App.tsx",
    ])
    try require(reviewCommand.type == .reviewRevert, "review revert command type was not decoded")
    try require(reviewCommand.path == "src/App.tsx", "review file path was not decoded")

    let artifactCommand = try HostCommandDecoder.decode([
        "id": "command-7",
        "contractVersion": 10,
        "type": "artifact.load",
        "projectId": "project-1",
        "artifactId": "artifact-fingerprint",
    ])
    try require(artifactCommand.type == .artifactLoad, "artifact load command type was not decoded")
    try require(artifactCommand.artifactId == "artifact-fingerprint", "opaque artifact identifier was not decoded")

    let temporaryRoot = FileManager.default.temporaryDirectory
        .appendingPathComponent("jarvis-workspace-probe-\(UUID().uuidString)", isDirectory: true)
    try FileManager.default.createDirectory(at: temporaryRoot, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: temporaryRoot) }

    let gitRoot = temporaryRoot.appendingPathComponent("git-review", isDirectory: true)
    let sourceRoot = gitRoot.appendingPathComponent("src", isDirectory: true)
    try FileManager.default.createDirectory(at: sourceRoot, withIntermediateDirectories: true)
    try runGit(["init", "-q"], at: gitRoot)
    let trackedFile = sourceRoot.appendingPathComponent("tracked.txt")
    let untouchedFile = sourceRoot.appendingPathComponent("untouched.txt")
    let deletedArtifactFile = sourceRoot.appendingPathComponent("deleted.png")
    try "baseline\n".write(to: trackedFile, atomically: true, encoding: .utf8)
    try "keep\n".write(to: untouchedFile, atomically: true, encoding: .utf8)
    try Data([0x89, 0x50, 0x4e, 0x47]).write(to: deletedArtifactFile)
    try runGit(["add", "--", "src/tracked.txt", "src/untouched.txt", "src/deleted.png"], at: gitRoot)
    try runGit(["-c", "user.name=Jarvis Probe", "-c", "user.email=probe@jarvis.local", "commit", "-qm", "baseline"], at: gitRoot)
    try "changed\n".write(to: trackedFile, atomically: true, encoding: .utf8)
    let untrackedFile = sourceRoot.appendingPathComponent("new.txt")
    try "new line\n".write(to: untrackedFile, atomically: true, encoding: .utf8)

    let reviewService = GitReviewService()
    var reviewSnapshot = try reviewService.snapshot(projectURL: gitRoot, projectId: "project-review")
    try require(reviewSnapshot.projectId == "project-review", "review snapshot lost native project scope")
    try require(reviewSnapshot.files.map(\.path) == ["src/new.txt", "src/tracked.txt"], "review files were not stable and path sorted")
    let trackedReview = reviewSnapshot.files.first { $0.path == "src/tracked.txt" }
    try require(trackedReview?.status == .modified, "tracked modification status was not parsed")
    try require(trackedReview?.additions == 1 && trackedReview?.deletions == 1, "tracked line counts were not parsed")
    try require(trackedReview?.hunks.first?.lines.map(\.kind) == [.deletion, .addition], "tracked hunk lines were not structured")
    let untrackedReview = reviewSnapshot.files.first { $0.path == "src/new.txt" }
    try require(untrackedReview?.status == .untracked && untrackedReview?.additions == 1, "untracked text file was not modeled")

    let boundedReviewService = GitReviewService(maxDiffBytes: 4)
    let initialBoundedId = try boundedReviewService.snapshot(projectURL: gitRoot, projectId: "project-review")
        .files.first { $0.path == "src/new.txt" }?.id
    try "new tail changed\n".write(to: untrackedFile, atomically: true, encoding: .utf8)
    let changedBoundedId = try boundedReviewService.snapshot(projectURL: gitRoot, projectId: "project-review")
        .files.first { $0.path == "src/new.txt" }?.id
    try require(initialBoundedId != changedBoundedId, "review fingerprint ignored changes beyond the displayed truncation limit")

    do {
        try reviewService.revert(projectURL: gitRoot, path: "../outside.txt")
        throw ProbeFailure.assertion("review revert accepted path traversal")
    } catch GitReviewError.invalidPath {
        // Expected.
    }

    try reviewService.revert(projectURL: gitRoot, path: "src/tracked.txt")
    let restoredTrackedText = try String(contentsOf: trackedFile, encoding: .utf8)
    let untouchedText = try String(contentsOf: untouchedFile, encoding: .utf8)
    try require(restoredTrackedText == "baseline\n", "tracked revert did not restore HEAD")
    try require(untouchedText == "keep\n", "tracked revert changed an unrelated file")
    try reviewService.revert(projectURL: gitRoot, path: "src/new.txt")
    try require(!FileManager.default.fileExists(atPath: untrackedFile.path), "untracked revert did not remove the selected file")
    reviewSnapshot = try reviewService.snapshot(projectURL: gitRoot, projectId: "project-review")
    try require(reviewSnapshot.files.isEmpty, "review snapshot did not refresh after all changes were reverted")

    let reportRoot = gitRoot.appendingPathComponent("reports", isDirectory: true)
    let artifactRoot = gitRoot.appendingPathComponent("artifacts", isDirectory: true)
    try FileManager.default.createDirectory(at: reportRoot, withIntermediateDirectories: true)
    try FileManager.default.createDirectory(at: artifactRoot, withIntermediateDirectories: true)
    let textArtifactFile = reportRoot.appendingPathComponent("summary.md")
    let imageArtifactFile = artifactRoot.appendingPathComponent("preview.png")
    let oversizedImageArtifactFile = artifactRoot.appendingPathComponent("oversized.png")
    let pdfArtifactFile = reportRoot.appendingPathComponent("result.pdf")
    let unsupportedArtifactFile = artifactRoot.appendingPathComponent("archive.bin")
    let svgArtifactFile = artifactRoot.appendingPathComponent("diagram.svg")
    let unicodeArtifactFile = reportRoot.appendingPathComponent("unicode.txt")
    let defaultTextLimitFile = reportRoot.appendingPathComponent("default-limit.txt")
    let defaultImageWithinLimitFile = artifactRoot.appendingPathComponent("default-within-limit.png")
    let defaultImageOverLimitFile = artifactRoot.appendingPathComponent("default-over-limit.png")
    let outsideFile = temporaryRoot.appendingPathComponent("outside.txt")
    try "abcdef".write(to: textArtifactFile, atomically: true, encoding: .utf8)
    try Data([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).write(to: imageArtifactFile)
    try Data(repeating: 0x41, count: 16).write(to: oversizedImageArtifactFile)
    try Data("%PDF-1.7\n".utf8).write(to: pdfArtifactFile)
    try Data([0x00, 0x01, 0x02]).write(to: unsupportedArtifactFile)
    try "<svg><text>safe</text></svg>".write(to: svgArtifactFile, atomically: true, encoding: .utf8)
    try "abcéz".write(to: unicodeArtifactFile, atomically: true, encoding: .utf8)
    try Data(repeating: 0x41, count: 256 * 1024 + 1).write(to: defaultTextLimitFile)
    try Data(repeating: 0x42, count: 4_000_001).write(to: defaultImageWithinLimitFile)
    try Data(repeating: 0x43, count: 8 * 1024 * 1024 + 1).write(to: defaultImageOverLimitFile)
    try "outside".write(to: outsideFile, atomically: true, encoding: .utf8)
    try FileManager.default.createSymbolicLink(
        at: artifactRoot.appendingPathComponent("escape.txt"),
        withDestinationURL: outsideFile
    )
    try FileManager.default.removeItem(at: deletedArtifactFile)

    let artifactService = ArtifactPreviewService(maxTextBytes: 4, maxImageBytes: 8)
    var artifactSnapshot = try artifactService.snapshot(projectURL: gitRoot, projectId: "project-artifact")
    try require(artifactSnapshot.projectId == "project-artifact", "artifact snapshot lost native project scope")
    try require(!artifactSnapshot.artifacts.map(\.path).contains("src/deleted.png"), "deleted files were exposed as preview artifacts")
    try require(artifactSnapshot.artifacts.first { $0.path == "reports/summary.md" }?.kind == .text, "text artifact was not classified")
    try require(artifactSnapshot.artifacts.first { $0.path == "artifacts/preview.png" }?.kind == .image, "image artifact was not classified")
    try require(artifactSnapshot.artifacts.first { $0.path == "reports/result.pdf" }?.kind == .pdf, "PDF artifact was not classified")
    try require(artifactSnapshot.artifacts.first { $0.path == "artifacts/archive.bin" }?.kind == .unsupported, "binary artifact was not kept as honest metadata")
    try require(artifactSnapshot.artifacts.first { $0.path == "artifacts/diagram.svg" }?.kind == .text, "SVG artifact was not forced into safe text preview")
    try require(artifactSnapshot.artifacts.first { $0.path == "artifacts/escape.txt" }?.kind == .unsupported, "symlink artifact was followed or misclassified")

    guard let textArtifact = artifactSnapshot.artifacts.first(where: { $0.path == "reports/summary.md" }),
          let imageArtifact = artifactSnapshot.artifacts.first(where: { $0.path == "artifacts/preview.png" }),
          let oversizedImageArtifact = artifactSnapshot.artifacts.first(where: { $0.path == "artifacts/oversized.png" }),
          let pdfArtifact = artifactSnapshot.artifacts.first(where: { $0.path == "reports/result.pdf" }),
          let unsupportedArtifact = artifactSnapshot.artifacts.first(where: { $0.path == "artifacts/archive.bin" }),
          let symlinkArtifact = artifactSnapshot.artifacts.first(where: { $0.path == "artifacts/escape.txt" }),
          let unicodeArtifact = artifactSnapshot.artifacts.first(where: { $0.path == "reports/unicode.txt" })
    else { throw ProbeFailure.assertion("artifact fixture metadata was incomplete") }
    let textPreview = try artifactService.preview(projectURL: gitRoot, projectId: "project-artifact", artifactId: textArtifact.id)
    try require(textPreview.text == "abcd" && textPreview.truncated, "text artifact preview was not bounded")
    let imagePreview = try artifactService.preview(projectURL: gitRoot, projectId: "project-artifact", artifactId: imageArtifact.id)
    try require(imagePreview.dataURL?.hasPrefix("data:image/png;base64,") == true, "image preview was not encoded as a bounded image data URL")
    let oversizedImagePreview = try artifactService.preview(
        projectURL: gitRoot,
        projectId: "project-artifact",
        artifactId: oversizedImageArtifact.id
    )
    try require(oversizedImagePreview.dataURL == nil && oversizedImagePreview.truncated,
                "oversized image artifact escaped the native payload bound")
    let pdfPreview = try artifactService.preview(projectURL: gitRoot, projectId: "project-artifact", artifactId: pdfArtifact.id)
    try require(pdfPreview.dataURL == nil && pdfPreview.text == nil, "PDF metadata preview unexpectedly embedded active content")
    let unicodePreview = try artifactService.preview(
        projectURL: gitRoot,
        projectId: "project-artifact",
        artifactId: unicodeArtifact.id
    )
    try require(unicodePreview.text == "abc" && unicodePreview.truncated,
                "bounded text preview split a valid UTF-8 scalar instead of returning a safe prefix")
    let resolvedTextURL = try artifactService.resolveArtifact(
        projectURL: gitRoot,
        projectId: "project-artifact",
        artifactId: textArtifact.id
    )
    try require(resolvedTextURL.standardizedFileURL == textArtifactFile.standardizedFileURL, "opaque artifact id resolved outside its native file")
    let resolvedUnsupportedURL = try artifactService.resolveArtifact(
        projectURL: gitRoot,
        projectId: "project-artifact",
        artifactId: unsupportedArtifact.id
    )
    try require(resolvedUnsupportedURL.standardizedFileURL == unsupportedArtifactFile.standardizedFileURL,
                "unsupported regular artifact could not use native Open or Reveal")
    do {
        _ = try artifactService.resolveArtifact(
            projectURL: gitRoot,
            projectId: "project-artifact",
            artifactId: symlinkArtifact.id
        )
        throw ProbeFailure.assertion("symlink artifact was eligible for a native action")
    } catch ArtifactPreviewError.unsupportedArtifact {
        // Expected.
    }

    let defaultArtifactService = ArtifactPreviewService()
    let defaultArtifactSnapshot = try defaultArtifactService.snapshot(projectURL: gitRoot, projectId: "project-default-limits")
    guard let defaultTextArtifact = defaultArtifactSnapshot.artifacts.first(where: { $0.path == "reports/default-limit.txt" }),
          let defaultImageWithinLimit = defaultArtifactSnapshot.artifacts.first(where: { $0.path == "artifacts/default-within-limit.png" }),
          let defaultImageOverLimit = defaultArtifactSnapshot.artifacts.first(where: { $0.path == "artifacts/default-over-limit.png" })
    else { throw ProbeFailure.assertion("default artifact limit fixtures were incomplete") }
    let defaultTextPreview = try defaultArtifactService.preview(
        projectURL: gitRoot,
        projectId: "project-default-limits",
        artifactId: defaultTextArtifact.id
    )
    try require(defaultTextPreview.text?.utf8.count == 256 * 1024 && defaultTextPreview.truncated,
                "default text preview did not enforce the 256 KiB contract")
    let defaultImageWithinLimitPreview = try defaultArtifactService.preview(
        projectURL: gitRoot,
        projectId: "project-default-limits",
        artifactId: defaultImageWithinLimit.id
    )
    try require(defaultImageWithinLimitPreview.dataURL != nil && !defaultImageWithinLimitPreview.truncated,
                "default image preview rejected a payload within the 8 MiB contract")
    let defaultImageOverLimitPreview = try defaultArtifactService.preview(
        projectURL: gitRoot,
        projectId: "project-default-limits",
        artifactId: defaultImageOverLimit.id
    )
    try require(defaultImageOverLimitPreview.dataURL == nil && defaultImageOverLimitPreview.truncated,
                "default image preview exceeded the 8 MiB contract")

    try "changed".write(to: textArtifactFile, atomically: true, encoding: .utf8)
    do {
        _ = try artifactService.preview(projectURL: gitRoot, projectId: "project-artifact", artifactId: textArtifact.id)
        throw ProbeFailure.assertion("stale artifact identifier was accepted after content changed")
    } catch ArtifactPreviewError.artifactChanged {
        // Expected.
    }
    do {
        _ = try artifactService.resolveArtifact(projectURL: gitRoot, projectId: "project-artifact", artifactId: "../outside.txt")
        throw ProbeFailure.assertion("artifact service accepted a renderer-composed path")
    } catch ArtifactPreviewError.artifactNotFound {
        // Expected.
    }
    artifactSnapshot = try artifactService.snapshot(projectURL: gitRoot, projectId: "project-artifact")
    try require(artifactSnapshot.artifacts.first { $0.path == "reports/summary.md" }?.id != textArtifact.id,
                "artifact fingerprint did not change with file content")

    let suiteName = "jarvis.workspace.probe.\(UUID().uuidString)"
    guard let defaults = UserDefaults(suiteName: suiteName) else {
        throw ProbeFailure.assertion("could not create isolated defaults suite")
    }
    defer { defaults.removePersistentDomain(forName: suiteName) }
    var generatedIds = ["project-1", "thread-1", "thread-2"]
    let makeStore = {
        WorkspaceStore(
            defaults: defaults,
            bookmarkEncoder: { Data($0.standardizedFileURL.path.utf8) },
            bookmarkResolver: { data in
                guard let path = String(data: data, encoding: .utf8) else { throw WorkspaceStoreError.invalidBookmark }
                return URL(fileURLWithPath: path)
            },
            nowMilliseconds: { 1_720_000_000_000 },
            idGenerator: { generatedIds.removeFirst() }
        )
    }

    let store = makeStore()
    let projectId = try store.addProject(temporaryRoot)
    try require(projectId == "project-1", "project id was not persisted")
    var snapshot = store.snapshot()
    try require(snapshot.projects.count == 1, "project library did not persist the project")
    try require(snapshot.threads.count == 1, "new project did not receive an initial thread")
    try require(snapshot.selectedProjectId == projectId, "new project was not selected")
    try require(snapshot.selectedThreadId == "thread-1", "initial thread was not selected")
    try require(snapshot.threads.first?.approvalPolicy == .manual, "new thread did not default to Manual approval")

    _ = try store.setApprovalPolicy(projectId: projectId, threadId: "thread-1", policy: .auto)
    do {
        _ = try store.setApprovalPolicy(projectId: "project-other", threadId: "thread-1", policy: .skip)
        throw ProbeFailure.assertion("cross-project approval policy update was accepted")
    } catch WorkspaceStoreError.threadNotFound {
        // Expected.
    }

    store.updateThreadTitle(threadId: "thread-1", title: "Inspect persistence")
    store.updateThreadSession(
        threadId: "thread-1",
        sessionId: "session-1",
        sessionPath: "/tmp/session-1.jsonl",
        sessionName: "Inspect persistence"
    )
    store.updateThreadStatus(threadId: "thread-1", status: .running)
    let secondThread = try store.createThread(projectId: projectId)
    try require(secondThread.id == "thread-2", "second thread id was not persisted")

    let reopened = makeStore()
    snapshot = reopened.snapshot()
    let restoredThread = snapshot.threads.first { $0.id == "thread-1" }
    try require(restoredThread?.sessionId == "session-1", "Jarvis session id did not survive store recreation")
    try require(restoredThread?.sessionPath == "/tmp/session-1.jsonl", "Jarvis session path did not survive store recreation")
    try require(restoredThread?.status == .idle, "running thread was not recovered to idle after relaunch")
    try require(restoredThread?.approvalPolicy == .auto, "approval policy did not survive store recreation")
    try require(snapshot.threads.first { $0.id == "thread-2" }?.approvalPolicy == .manual,
                "newly created second thread did not retain Manual approval")
    let restoredProjectURL = try reopened.resolveProject(projectId: projectId)
    try require(restoredProjectURL?.standardizedFileURL == temporaryRoot.standardizedFileURL,
                "project bookmark did not resolve after relaunch")

    let migrationSuiteName = "jarvis.workspace.migration-probe.\(UUID().uuidString)"
    guard let migrationDefaults = UserDefaults(suiteName: migrationSuiteName) else {
        throw ProbeFailure.assertion("could not create migration defaults suite")
    }
    defer { migrationDefaults.removePersistentDomain(forName: migrationSuiteName) }
    let legacyWorkspace: [String: Any] = [
        "schemaVersion": 2,
        "projects": [[
            "id": "legacy-project",
            "name": "Legacy",
            "fallbackPath": temporaryRoot.path,
            "bookmark": Data(temporaryRoot.standardizedFileURL.path.utf8).base64EncodedString(),
            "lastOpenedAt": 1_720_000_000_000 as Int64,
        ]],
        "threads": [[
            "id": "legacy-thread",
            "projectId": "legacy-project",
            "title": "Legacy thread",
            "status": "idle",
            "createdAt": 1_720_000_000_000 as Int64,
            "updatedAt": 1_720_000_000_000 as Int64,
        ]],
        "selectedProjectId": "legacy-project",
        "selectedThreadId": "legacy-thread",
    ]
    migrationDefaults.set(try JSONSerialization.data(withJSONObject: legacyWorkspace), forKey: "jarvis.workspace.v2")
    let migratedStore = WorkspaceStore(
        defaults: migrationDefaults,
        bookmarkEncoder: { Data($0.standardizedFileURL.path.utf8) },
        bookmarkResolver: { data in
            guard let path = String(data: data, encoding: .utf8) else { throw WorkspaceStoreError.invalidBookmark }
            return URL(fileURLWithPath: path)
        },
        nowMilliseconds: { 1_720_000_000_000 },
        idGenerator: { "migration-unused" }
    )
    try require(migratedStore.snapshot().threads.first?.approvalPolicy == .manual,
                "schema-v2 thread did not migrate to Manual approval")

    reopened.removeProject(projectId: projectId)
    snapshot = reopened.snapshot()
    try require(snapshot.projects.isEmpty && snapshot.threads.isEmpty, "project removal did not cascade to threads")

    let missingProject = URL(fileURLWithPath: "/tmp/jarvis-native-contract-probe-missing")
    do {
        try RuntimeSupervisor().start(projectURL: missingProject, threadId: "thread-missing", sessionPath: nil)
        throw ProbeFailure.assertion("missing project directory was accepted")
    } catch RuntimeSupervisorError.invalidProject(let path) {
        try require(path == missingProject.path, "invalid project error reported the wrong path")
    }

    let followUpCommandLog = temporaryRoot.appendingPathComponent("follow-up-commands.log")
    let fakeFollowUpRuntime = temporaryRoot.appendingPathComponent("fake-follow-up-runtime.py")
    try """
    #!/usr/bin/env python3
    import json
    import os
    import sys
    import time

    with open(os.environ["JARVIS_TEST_FOLLOW_UP_LOG"], "a", encoding="utf-8") as log:
        for line in sys.stdin:
            command = json.loads(line)
            log.write(json.dumps(command) + "\\n")
            log.flush()
            command_id = command.get("id")
            if command["type"] == "get_state":
                if os.environ.get("JARVIS_TEST_DELAY_FOLLOW_UP_BOOTSTRAP") == "1":
                    time.sleep(0.25)
                print(json.dumps({"id": command_id, "type": "response", "command": "get_state", "success": True, "data": {"sessionId": "follow-up-session", "model": {"provider": "anthropic", "id": "claude-opus", "name": "Opus", "reasoning": True}, "thinkingLevel": "high"}}), flush=True)
            elif command["type"] == "get_messages":
                print(json.dumps({"id": command_id, "type": "response", "command": "get_messages", "success": True, "data": {"messages": []}}), flush=True)
            elif command["type"] == "get_available_models":
                print(json.dumps({"id": command_id, "type": "response", "command": "get_available_models", "success": True, "data": {"models": [{"provider": "anthropic", "id": "claude-opus", "name": "Opus", "reasoning": True, "thinkingLevelMap": {"off": "off", "high": "high"}}]}}), flush=True)
            elif command["type"] == "prompt":
                behavior = command.get("streamingBehavior")
                if behavior == "followUp":
                    print(json.dumps({"type": "queue_update", "steering": [], "followUp": [command["message"]]}), flush=True)
                elif behavior == "steer":
                    print(json.dumps({"type": "queue_update", "steering": [command["message"]], "followUp": []}), flush=True)
                else:
                    print(json.dumps({"type": "agent_start"}), flush=True)
    """.write(to: fakeFollowUpRuntime, atomically: true, encoding: .utf8)
    try FileManager.default.setAttributes([.posixPermissions: 0o755], ofItemAtPath: fakeFollowUpRuntime.path)
    setenv("JARVIS_TEST_FOLLOW_UP_LOG", followUpCommandLog.path, 1)
    defer { unsetenv("JARVIS_TEST_FOLLOW_UP_LOG") }

    let followUpSupervisor = RuntimeSupervisor(
        launcherResolver: { (fakeFollowUpRuntime, ["--mode", "rpc"]) },
        stopGracePeriod: 0.05
    )
    let runtimeQueueStateLock = NSLock()
    var followUpReady = false
    var runtimeQueueEvents: [(URL, String, [String: Any])] = []
    followUpSupervisor.onStatus = { _, _, status, _ in
        guard status == "ready" else { return }
        runtimeQueueStateLock.lock()
        followUpReady = true
        runtimeQueueStateLock.unlock()
    }
    followUpSupervisor.onEvent = { project, threadId, event in
        guard event["type"] as? String == "queue_update" else { return }
        runtimeQueueStateLock.lock()
        runtimeQueueEvents.append((project, threadId, event))
        runtimeQueueStateLock.unlock()
    }
    try followUpSupervisor.start(
        projectURL: temporaryRoot,
        threadId: "thread-follow-up",
        sessionPath: nil
    )
    try require(waitUntil {
        runtimeQueueStateLock.lock()
        defer { runtimeQueueStateLock.unlock() }
        return followUpReady
    }, "follow-up runtime did not finish bootstrap")
    try followUpSupervisor.sendPrompt("Inspect the project")
    try followUpSupervisor.sendPrompt("Then run the tests")
    try followUpSupervisor.sendPrompt("Prioritize the failing test", delivery: .steer)
    try require(waitUntil {
        runtimeQueueStateLock.lock()
        defer { runtimeQueueStateLock.unlock() }
        return runtimeQueueEvents.count == 2
    }, "runtime queue events were not forwarded")
    runtimeQueueStateLock.lock()
    let capturedRuntimeQueueEvents = runtimeQueueEvents
    runtimeQueueStateLock.unlock()
    let followUpCommands = try String(contentsOf: followUpCommandLog, encoding: .utf8)
        .split(separator: "\n")
        .compactMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) as? [String: Any] }
        .filter { $0["type"] as? String == "prompt" }
    try require(followUpCommands.count == 3, "runtime prompt commands were not written exactly once")
    try require(followUpCommands[0]["streamingBehavior"] == nil,
                "ready runtime prompt was incorrectly queued")
    try require(followUpCommands[1]["streamingBehavior"] as? String == "followUp",
                "busy runtime prompt did not default to Jarvis follow-up scheduling")
    try require(followUpCommands[2]["streamingBehavior"] as? String == "steer",
                "busy steering prompt did not use Jarvis steer scheduling")
    let followUpQueueEvent = capturedRuntimeQueueEvents.first { $0.2["followUp"] as? [String] == ["Then run the tests"] }
    let steeringQueueEvent = capturedRuntimeQueueEvents.first { $0.2["steering"] as? [String] == ["Prioritize the failing test"] }
    try require(
        followUpQueueEvent?.0.standardizedFileURL == temporaryRoot.standardizedFileURL &&
        followUpQueueEvent?.1 == "thread-follow-up",
        "follow-up queue event lost its launch project or thread scope"
    )
    try require(
        steeringQueueEvent?.0.standardizedFileURL == temporaryRoot.standardizedFileURL &&
        steeringQueueEvent?.1 == "thread-follow-up",
        "steering queue event lost its launch project or thread scope"
    )
    followUpSupervisor.stop()

    var writeFailureStatus = "stopped"
    let writeFailureSupervisor = RuntimeSupervisor(
        launcherResolver: { (fakeFollowUpRuntime, ["--mode", "rpc"]) },
        stopGracePeriod: 0.05,
        promptWriter: { _ in
            throw NSError(domain: "JarvisPromptWriteProbe", code: 1)
        }
    )
    writeFailureSupervisor.onStatus = { _, _, status, _ in
        writeFailureStatus = status
    }
    try writeFailureSupervisor.start(
        projectURL: temporaryRoot,
        threadId: "thread-write-failure",
        sessionPath: nil
    )
    try require(waitUntil { writeFailureStatus == "ready" }, "write-failure runtime did not finish bootstrap")
    do {
        try writeFailureSupervisor.sendPrompt("Must fail")
        throw ProbeFailure.assertion("forced prompt write failure was not surfaced")
    } catch {
        let failure = error as NSError
        try require(failure.domain == "JarvisPromptWriteProbe", "unexpected prompt write failure surfaced")
    }
    try require(writeFailureStatus == "ready", "failed prompt write left the runtime incorrectly busy")
    writeFailureSupervisor.stop()

    setenv("JARVIS_TEST_DELAY_FOLLOW_UP_BOOTSTRAP", "1", 1)
    let notReadySupervisor = RuntimeSupervisor(
        launcherResolver: { (fakeFollowUpRuntime, ["--mode", "rpc"]) },
        stopGracePeriod: 0.05
    )
    try notReadySupervisor.start(
        projectURL: temporaryRoot,
        threadId: "thread-not-ready",
        sessionPath: nil
    )
    do {
        try notReadySupervisor.sendPrompt("Too soon")
        throw ProbeFailure.assertion("prompt was accepted before the runtime became ready")
    } catch let error as RuntimeSupervisorError {
        try require(error.localizedDescription == "Jarvis is not ready to accept a prompt.",
                    "non-ready prompt rejection was not fixed and renderer-safe")
    }
    notReadySupervisor.stop()
    unsetenv("JARVIS_TEST_DELAY_FOLLOW_UP_BOOTSTRAP")

    let commandLog = temporaryRoot.appendingPathComponent("commands.log")
    let fakeSessionRuntime = temporaryRoot.appendingPathComponent("fake-session-runtime.py")
    try """
    #!/usr/bin/env python3
    import json
    import os
    import select
    import sys

    def read_line():
        data = bytearray()
        while True:
            byte = os.read(sys.stdin.fileno(), 1)
            if not byte:
                return bytes(data) if data else None
            if byte == b"\\n":
                return bytes(data)
            data.extend(byte)

    current_model = {"provider": "anthropic", "id": "claude-opus", "name": "Opus", "reasoning": True}
    thinking_level = "high"
    models_should_fail = os.environ.get("JARVIS_TEST_MODELS_FAIL") == "1"
    malformed_refresh_pending = os.environ.get("JARVIS_TEST_MALFORMED_REFRESH") == "1"
    reorder_passive_refresh = os.environ.get("JARVIS_TEST_REORDER_PASSIVE_REFRESH") == "1"
    model_request_count = 0
    state_request_count = 0
    first_passive_state_id = None
    if os.environ.get("JARVIS_TEST_INVALID_STDOUT") == "1":
        print("not-json token=do-not-forward", flush=True)
    with open(os.environ["JARVIS_TEST_COMMAND_LOG"], "a", encoding="utf-8") as log:
        while True:
            line = read_line()
            if line is None:
                break
            command = json.loads(line)
            log.write(json.dumps(command) + "\\n")
            log.flush()
            command_id = command.get("id")
            if command["type"] == "switch_session":
                premature = bool(select.select([sys.stdin.fileno()], [], [], 0.15)[0])
                payload = {"id": command_id, "type": "response", "command": "switch_session", "success": not premature, "data": {"cancelled": False}}
                if premature:
                    payload["error"] = "Hydration was requested before session switching completed"
            elif command["type"] == "get_state":
                state_request_count += 1
                if os.environ.get("JARVIS_TEST_STATE_FAIL") == "1":
                    payload = {"id": command_id, "type": "response", "command": "get_state", "success": False, "error": "State failed token=do-not-forward"}
                elif reorder_passive_refresh and state_request_count == 2:
                    first_passive_state_id = command_id
                    continue
                elif reorder_passive_refresh and state_request_count == 3:
                    newer = {"id": command_id, "type": "response", "command": "get_state", "success": True, "data": {"sessionId": "session-1", "sessionFile": "/tmp/session-1.jsonl", "sessionName": "Restored", "model": current_model, "thinkingLevel": "low"}}
                    older = {"id": first_passive_state_id, "type": "response", "command": "get_state", "success": True, "data": {"sessionId": "session-1", "sessionFile": "/tmp/session-1.jsonl", "sessionName": "Restored", "model": current_model, "thinkingLevel": "high"}}
                    print(json.dumps(newer), flush=True)
                    print(json.dumps(older), flush=True)
                    continue
                else:
                    payload = {"id": command_id, "type": "response", "command": "get_state", "success": True, "data": {"sessionId": "session-1", "sessionFile": "/tmp/session-1.jsonl", "sessionName": "Restored", "model": current_model, "thinkingLevel": thinking_level}}
            elif command["type"] == "get_messages":
                payload = {"id": command_id, "type": "response", "command": "get_messages", "success": True, "data": {"messages": []}}
            elif command["type"] == "get_fork_messages":
                payload = {"id": command_id, "type": "response", "command": "get_fork_messages", "success": True, "data": {"messages": [{"entryId": "entry-1", "text": "Inspect the app"}]}}
            elif command["type"] == "get_available_models":
                model_request_count += 1
                if models_should_fail:
                    models_should_fail = False
                    payload = {"id": command_id, "type": "response", "command": "get_available_models", "success": False, "error": "Catalog unavailable; token=do-not-forward"}
                elif malformed_refresh_pending and model_request_count > 1:
                    malformed_refresh_pending = False
                    payload = {"id": command_id, "type": "response", "command": "get_available_models", "success": True, "data": {"models": "invalid"}}
                else:
                    payload = {"id": command_id, "type": "response", "command": "get_available_models", "success": True, "data": {"models": [{"provider": "anthropic", "id": "claude-opus", "name": "Opus", "reasoning": True, "thinkingLevelMap": {"off": "off", "low": "low", "high": "high"}}, {"provider": "openai", "id": "plain", "name": "Plain", "reasoning": False}]}}
            elif command["type"] == "set_model":
                if command["provider"] == "openai" and command["modelId"] == "plain":
                    current_model = {"provider": "openai", "id": "plain", "name": "Plain", "reasoning": False}
                    thinking_level = "off"
                payload = {"id": command_id, "type": "response", "command": "set_model", "success": True}
            elif command["type"] == "set_thinking_level":
                if command["level"] == "low":
                    payload = {"id": command_id, "type": "response", "command": "set_thinking_level", "success": False, "error": "Thinking level rejected"}
                else:
                    thinking_level = command["level"]
                    payload = {"id": command_id, "type": "response", "command": "set_thinking_level", "success": True}
            else:
                payload = {"id": command_id, "type": "response", "command": command["type"], "success": True}
            print(json.dumps(payload), flush=True)
            if reorder_passive_refresh and command["type"] == "get_messages":
                print(json.dumps({"type": "agent_end"}), flush=True)
                print(json.dumps({"type": "agent_end"}), flush=True)
    """.write(to: fakeSessionRuntime, atomically: true, encoding: .utf8)
    try FileManager.default.setAttributes([.posixPermissions: 0o755], ofItemAtPath: fakeSessionRuntime.path)
    setenv("JARVIS_TEST_COMMAND_LOG", commandLog.path, 1)
    defer { unsetenv("JARVIS_TEST_COMMAND_LOG") }

    let sessionSupervisor = RuntimeSupervisor(
        launcherResolver: { (fakeSessionRuntime, ["--mode", "rpc"]) },
        stopGracePeriod: 0.05
    )
    var readyThread: String?
    var restoredSession: String?
    var restoredSettings: RuntimeSettingsSnapshot?
    var settingsErrors: [(String?, String, String)] = []
    sessionSupervisor.onStatus = { _, threadId, status, _ in
        if status == "ready" { readyThread = threadId }
    }
    sessionSupervisor.onSessionState = { _, threadId, sessionId, _, _ in
        if threadId == "thread-restore" { restoredSession = sessionId }
    }
    sessionSupervisor.onSettings = { _, threadId, settings in
        if threadId == "thread-restore" { restoredSettings = settings }
    }
    sessionSupervisor.onSettingsError = { _, _, commandId, code, message in
        settingsErrors.append((commandId, code, message))
    }
    try sessionSupervisor.start(
        projectURL: temporaryRoot,
        threadId: "thread-restore",
        sessionPath: "/tmp/session-1.jsonl"
    )
    try require(waitUntil {
        readyThread == "thread-restore" && restoredSession == "session-1" &&
        restoredSettings?.availableModels.first?.id == "claude-opus"
    }, "runtime bootstrap did not restore and hydrate thread settings")
    let bootstrapCommands = try String(contentsOf: commandLog, encoding: .utf8)
        .split(separator: "\n")
        .compactMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) as? [String: Any] }
    try require(bootstrapCommands.map { $0["type"] as? String } == [
        "switch_session", "get_state", "get_messages", "get_available_models",
    ], "runtime bootstrap commands were not ordered safely")
    try require(bootstrapCommands.first?["sessionPath"] as? String == "/tmp/session-1.jsonl",
                "runtime did not request the persisted Jarvis session path")

    try sessionSupervisor.setThinkingLevel(.low, commandId: "settings-rejected")
    try require(waitUntil { settingsErrors.contains { $0.0 == "settings-rejected" && $0.1 == "runtime-settings-rpc-failed" } },
                "rejected thinking mutation did not return a command-correlated error")
    try require(settingsErrors.first { $0.0 == "settings-rejected" }?.2 == "Jarvis rejected the runtime settings change.",
                "runtime settings mutation forwarded an unbounded raw RPC error")
    try require(restoredSettings?.thinkingLevel == .high,
                "rejected thinking mutation replaced the last authoritative snapshot")

    var forkMessages: [[String: Any]] = []
    sessionSupervisor.onForkMessages = { _, threadId, messages in
        if threadId == "thread-restore" { forkMessages = messages }
    }
    try sessionSupervisor.refreshForkMessages(commandId: "fork-messages")
    try require(waitUntil {
        forkMessages.first?["entryId"] as? String == "entry-1" && forkMessages.first?["text"] as? String == "Inspect the app"
    }, "runtime fork-message index did not hydrate")
    let forkMessageCommands = try String(contentsOf: commandLog, encoding: .utf8)
        .split(separator: "\n")
        .compactMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) as? [String: Any] }
    try require(forkMessageCommands.contains { $0["type"] as? String == "get_fork_messages" },
                "fork-message lookup did not use the exact Jarvis RPC command")
    try sessionSupervisor.setModel(provider: "openai", modelId: "plain", commandId: "settings-model")
    do {
        try sessionSupervisor.setThinkingLevel(.low, commandId: "settings-concurrent")
        throw ProbeFailure.assertion("a second runtime settings mutation was accepted while one was pending")
    } catch RuntimeSettingsSupervisorError.busy {
        // Expected.
    }
    try require(waitUntil {
        restoredSettings?.currentModel?.provider == "openai" && restoredSettings?.thinkingLevel == .off
    }, "successful model mutation did not refresh authoritative state")
    do {
        try sessionSupervisor.setThinkingLevel(.high, commandId: "settings-unsupported")
        throw ProbeFailure.assertion("unsupported thinking level was sent to a non-reasoning model")
    } catch RuntimeSettingsSupervisorError.unsupportedThinkingLevel {
        // Expected.
    }
    let mutationCommands = try String(contentsOf: commandLog, encoding: .utf8)
        .split(separator: "\n")
        .compactMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) as? [String: Any] }
    try require(mutationCommands.contains { $0["type"] as? String == "set_model" && $0["provider"] as? String == "openai" },
                "model mutation did not use the exact Jarvis RPC command")
    try require(mutationCommands.contains { $0["type"] as? String == "set_thinking_level" && $0["level"] as? String == "low" },
                "thinking mutation did not use the exact Jarvis RPC command")
    sessionSupervisor.stop()

    setenv("JARVIS_TEST_MODELS_FAIL", "1", 1)
    let degradedSettingsSupervisor = RuntimeSupervisor(
        launcherResolver: { (fakeSessionRuntime, ["--mode", "rpc"]) },
        stopGracePeriod: 0.05
    )
    var degradedRuntimeReady = false
    var degradedSettings: RuntimeSettingsSnapshot?
    var degradedSettingsErrors: [(String?, String, String)] = []
    degradedSettingsSupervisor.onStatus = { _, _, status, _ in
        if status == "ready" { degradedRuntimeReady = true }
    }
    degradedSettingsSupervisor.onSettings = { _, _, settings in
        degradedSettings = settings
    }
    degradedSettingsSupervisor.onSettingsError = { _, _, commandId, code, message in
        degradedSettingsErrors.append((commandId, code, message))
    }
    try degradedSettingsSupervisor.start(
        projectURL: temporaryRoot,
        threadId: "thread-degraded-settings",
        sessionPath: nil
    )
    try require(waitUntil {
        degradedRuntimeReady && degradedSettingsErrors.contains { $0.1 == "runtime-settings-rpc-failed" }
    }, "model catalog failure blocked session readiness or omitted the recoverable settings error")
    try require(!degradedSettingsErrors.contains { $0.2.contains("do-not-forward") },
                "model catalog failure forwarded raw RPC details to the renderer")
    try degradedSettingsSupervisor.refreshSettings(commandId: "settings-recover")
    try require(waitUntil { degradedSettings?.availableModels.first?.id == "claude-opus" },
                "explicit refresh could not recover settings after bootstrap catalog failure")
    degradedSettingsSupervisor.stop()
    unsetenv("JARVIS_TEST_MODELS_FAIL")

    setenv("JARVIS_TEST_MALFORMED_REFRESH", "1", 1)
    let malformedRefreshSupervisor = RuntimeSupervisor(
        launcherResolver: { (fakeSessionRuntime, ["--mode", "rpc"]) },
        stopGracePeriod: 0.05
    )
    var malformedRefreshReady = false
    var malformedRefreshSnapshots = 0
    var malformedRefreshErrors: [(String?, String)] = []
    malformedRefreshSupervisor.onStatus = { _, _, status, _ in
        if status == "ready" { malformedRefreshReady = true }
    }
    malformedRefreshSupervisor.onSettings = { _, _, _ in malformedRefreshSnapshots += 1 }
    malformedRefreshSupervisor.onSettingsError = { _, _, commandId, code, _ in
        malformedRefreshErrors.append((commandId, code))
    }
    try malformedRefreshSupervisor.start(
        projectURL: temporaryRoot,
        threadId: "thread-malformed-refresh",
        sessionPath: nil
    )
    try require(waitUntil { malformedRefreshReady && malformedRefreshSnapshots == 1 },
                "malformed-refresh fixture did not finish bootstrap")
    try malformedRefreshSupervisor.refreshSettings(commandId: "settings-malformed")
    try require(waitUntil {
        malformedRefreshErrors.contains { $0.0 == "settings-malformed" && $0.1 == "runtime-settings-unavailable" }
    }, "malformed settings refresh did not emit a recoverable error")
    try malformedRefreshSupervisor.refreshSettings(commandId: "settings-retry")
    try require(waitUntil { malformedRefreshSnapshots == 2 },
                "malformed settings refresh left the supervisor permanently busy")
    malformedRefreshSupervisor.stop()
    unsetenv("JARVIS_TEST_MALFORMED_REFRESH")

    setenv("JARVIS_TEST_STATE_FAIL", "1", 1)
    setenv("JARVIS_TEST_INVALID_STDOUT", "1", 1)
    let sanitizedFailureSupervisor = RuntimeSupervisor(
        launcherResolver: { (fakeSessionRuntime, ["--mode", "rpc"]) },
        stopGracePeriod: 0.05
    )
    var sanitizedFailureDetails: [String] = []
    sanitizedFailureSupervisor.onStatus = { _, _, status, detail in
        if status == "failed", let detail { sanitizedFailureDetails.append(detail) }
    }
    sanitizedFailureSupervisor.onError = { _, message in sanitizedFailureDetails.append(message) }
    try sanitizedFailureSupervisor.start(
        projectURL: temporaryRoot,
        threadId: "thread-sanitized-failure",
        sessionPath: nil
    )
    try require(waitUntil { sanitizedFailureDetails.count >= 3 },
                "protocol and bootstrap failures were not surfaced")
    try require(!sanitizedFailureDetails.contains { $0.contains("do-not-forward") },
                "runtime protocol or bootstrap failure exposed raw runtime output")
    sanitizedFailureSupervisor.stop()
    unsetenv("JARVIS_TEST_STATE_FAIL")
    unsetenv("JARVIS_TEST_INVALID_STDOUT")

    setenv("JARVIS_TEST_REORDER_PASSIVE_REFRESH", "1", 1)
    let passiveRefreshSupervisor = RuntimeSupervisor(
        launcherResolver: { (fakeSessionRuntime, ["--mode", "rpc"]) },
        stopGracePeriod: 0.05
    )
    var passiveRefreshLevels: [ThinkingLevel] = []
    passiveRefreshSupervisor.onSettings = { _, _, settings in
        passiveRefreshLevels.append(settings.thinkingLevel)
    }
    try passiveRefreshSupervisor.start(
        projectURL: temporaryRoot,
        threadId: "thread-passive-refresh",
        sessionPath: nil
    )
    try require(waitUntil { passiveRefreshLevels.contains(.low) },
                "newest automatic runtime settings refresh was not emitted")
    Thread.sleep(forTimeInterval: 0.1)
    try require(passiveRefreshLevels.last == .low,
                "an older automatic runtime settings refresh overwrote newer state")
    passiveRefreshSupervisor.stop()
    unsetenv("JARVIS_TEST_REORDER_PASSIVE_REFRESH")

    let approvalCommandLog = temporaryRoot.appendingPathComponent("approval-commands.log")
    let fakeApprovalRuntime = temporaryRoot.appendingPathComponent("fake-approval-runtime.py")
    try """
    #!/usr/bin/env python3
    import json
    import os
    import sys

    with open(os.environ["JARVIS_TEST_APPROVAL_LOG"], "a", encoding="utf-8") as log:
        for line in sys.stdin:
            command = json.loads(line)
            log.write(json.dumps(command) + "\\n")
            log.flush()
            command_id = command.get("id")
            if command["type"] == "get_state":
                print(json.dumps({"id": command_id, "type": "response", "command": "get_state", "success": True, "data": {"sessionId": "approval-session"}}), flush=True)
            elif command["type"] == "get_messages":
                print(json.dumps({"id": command_id, "type": "response", "command": "get_messages", "success": True, "data": {"messages": []}}), flush=True)
            elif command["type"] == "get_available_models":
                print(json.dumps({"id": command_id, "type": "response", "command": "get_available_models", "success": True, "data": {"models": []}}), flush=True)
            elif command["type"] == "prompt":
                request_id, method = command["message"].split(":", 1)
                request = {"type": "extension_ui_request", "id": request_id, "method": method, "title": request_id}
                print(json.dumps(request), flush=True)
                if request_id == "duplicate-confirm":
                    print(json.dumps(request), flush=True)
    """.write(to: fakeApprovalRuntime, atomically: true, encoding: .utf8)
    try FileManager.default.setAttributes([.posixPermissions: 0o755], ofItemAtPath: fakeApprovalRuntime.path)
    setenv("JARVIS_TEST_APPROVAL_LOG", approvalCommandLog.path, 1)
    defer { unsetenv("JARVIS_TEST_APPROVAL_LOG") }

    let approvalSupervisor = RuntimeSupervisor(
        launcherResolver: { (fakeApprovalRuntime, ["--mode", "rpc"]) },
        stopGracePeriod: 0.05
    )
    var approvalReady = false
    var approvalEvents: [[String: Any]] = []
    approvalSupervisor.onStatus = { _, _, status, _ in
        if status == "ready" { approvalReady = true }
    }
    approvalSupervisor.onEvent = { _, _, event in
        if event["type"] as? String == "extension_ui_request" { approvalEvents.append(event) }
    }
    try approvalSupervisor.start(
        projectURL: temporaryRoot,
        threadId: "thread-approval",
        sessionPath: nil,
        approvalPolicy: .manual
    )
    try require(waitUntil { approvalReady }, "approval runtime did not finish bootstrap")

    try approvalSupervisor.sendPrompt("manual-confirm:confirm")
    try require(waitUntil { approvalEvents.contains { $0["id"] as? String == "manual-confirm" } },
                "Manual did not forward confirm for user input")

    approvalSupervisor.setApprovalPolicy(.auto)
    try approvalSupervisor.sendPrompt("auto-confirm:confirm")
    try approvalSupervisor.sendPrompt("auto-select:select")
    try require(waitUntil {
        approvalEvents.contains { event in
            guard event["id"] as? String == "auto-confirm",
                  let resolution = event["nativeResolution"] as? [String: Any]
            else { return false }
            return resolution["policy"] as? String == "auto" && resolution["decision"] as? String == "approved"
        } && approvalEvents.contains { event in
            event["id"] as? String == "auto-select" && event["nativeResolution"] == nil
        }
    }, "Auto did not resolve only confirm requests")

    approvalSupervisor.setApprovalPolicy(.skip)
    for method in ["confirm", "select", "input", "editor"] {
        try approvalSupervisor.sendPrompt("skip-\(method):\(method)")
    }
    try approvalSupervisor.sendPrompt("duplicate-confirm:confirm")
    try require(waitUntil {
        ["skip-confirm", "skip-select", "skip-input", "skip-editor", "duplicate-confirm"].allSatisfy { id in
            approvalEvents.contains { $0["id"] as? String == id && $0["nativeResolution"] != nil }
        }
    }, "Skip did not visibly resolve every blocking request kind")
    _ = waitUntil(timeout: 0.2) { false }

    let approvalCommands = try String(contentsOf: approvalCommandLog, encoding: .utf8)
        .split(separator: "\n")
        .compactMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) as? [String: Any] }
    let automaticResponses = approvalCommands.filter { $0["type"] as? String == "extension_ui_response" }
    try require(automaticResponses.count == 6, "approval policy wrote an unexpected number of automatic responses")
    try require(!automaticResponses.contains { $0["id"] as? String == "manual-confirm" || $0["id"] as? String == "auto-select" },
                "Manual or Auto fallback request was answered automatically")
    try require(automaticResponses.first { $0["id"] as? String == "auto-confirm" }?["confirmed"] as? Bool == true,
                "Auto confirm did not write an affirmative response")
    try require(automaticResponses.first { $0["id"] as? String == "skip-confirm" }?["confirmed"] as? Bool == false,
                "Skip confirm did not write a negative response")
    for id in ["skip-select", "skip-input", "skip-editor"] {
        try require(automaticResponses.first { $0["id"] as? String == id }?["cancelled"] as? Bool == true,
                    "Skip did not cancel \(id)")
    }
    try require(automaticResponses.filter { $0["id"] as? String == "duplicate-confirm" }.count == 1,
                "duplicate extension request received more than one automatic response")
    try require(approvalEvents.filter { $0["id"] as? String == "duplicate-confirm" }.count == 1,
                "duplicate automatically resolved request was forwarded more than once")
    approvalSupervisor.stop()

    var fallbackReady = false
    var fallbackEvents: [[String: Any]] = []
    var fallbackErrors: [(String, String)] = []
    let fallbackSupervisor = RuntimeSupervisor(
        launcherResolver: { (fakeApprovalRuntime, ["--mode", "rpc"]) },
        stopGracePeriod: 0.05,
        automaticResponseWriter: { _ in
            throw NSError(
                domain: "RuntimeSupervisorProbe",
                code: 1,
                userInfo: [NSLocalizedDescriptionKey: "simulated write failure"]
            )
        }
    )
    fallbackSupervisor.onStatus = { _, _, status, _ in
        if status == "ready" { fallbackReady = true }
    }
    fallbackSupervisor.onEvent = { _, _, event in
        if event["type"] as? String == "extension_ui_request" { fallbackEvents.append(event) }
    }
    fallbackSupervisor.onError = { code, message in fallbackErrors.append((code, message)) }
    try fallbackSupervisor.start(
        projectURL: temporaryRoot,
        threadId: "thread-approval-fallback",
        sessionPath: nil,
        approvalPolicy: .skip
    )
    try require(waitUntil { fallbackReady }, "fallback approval runtime did not finish bootstrap")
    try fallbackSupervisor.sendPrompt("fallback-confirm:confirm")
    try require(waitUntil {
        fallbackEvents.contains { $0["id"] as? String == "fallback-confirm" } &&
        fallbackErrors.contains { $0.0 == "approval-auto-response-failed" }
    }, "automatic write failure did not surface the request and host error")
    guard let fallbackEvent = fallbackEvents.first(where: { $0["id"] as? String == "fallback-confirm" }) else {
        throw ProbeFailure.assertion("missing fallback approval request")
    }
    try require(fallbackEvent["nativeResolution"] == nil,
                "failed automatic write was incorrectly marked resolved")
    fallbackSupervisor.stop()

    let pidLog = temporaryRoot.appendingPathComponent("pids.log")
    let fakeRuntime = temporaryRoot.appendingPathComponent("fake-runtime.py")
    try """
    #!/usr/bin/env python3
    import os
    import signal
    import time
    with open(os.environ["JARVIS_TEST_PID_LOG"], "a", encoding="utf-8") as handle:
        handle.write(f"{os.getpid()}\\n")
        handle.flush()
    signal.signal(signal.SIGTERM, lambda *_: time.sleep(5))
    while True:
        signal.pause()
    """.write(to: fakeRuntime, atomically: true, encoding: .utf8)
    try FileManager.default.setAttributes([.posixPermissions: 0o755], ofItemAtPath: fakeRuntime.path)
    setenv("JARVIS_TEST_PID_LOG", pidLog.path, 1)
    defer { unsetenv("JARVIS_TEST_PID_LOG") }

    let supervisor = RuntimeSupervisor(
        launcherResolver: { (fakeRuntime, ["--mode", "rpc"]) },
        stopGracePeriod: 0.05
    )
    defer { supervisor.stop() }
    try supervisor.start(projectURL: temporaryRoot, threadId: "thread-overlap-1", sessionPath: nil)
    var firstPIDText: String?
    try require(waitUntil {
        guard let contents = try? String(contentsOf: pidLog, encoding: .utf8) else { return false }
        firstPIDText = contents.split(separator: "\n").first.map(String.init)
        return firstPIDText.flatMap(Int32.init) != nil
    }, "fake runtime did not report its process id")
    guard let firstPIDText, let firstPID = Int32(firstPIDText) else {
        throw ProbeFailure.assertion("fake runtime did not report its first process id")
    }
    try supervisor.start(projectURL: temporaryRoot, threadId: "thread-overlap-2", sessionPath: nil)
    try require(kill(firstPID, 0) != 0, "replacement runtime started before the previous process exited")

    let decoder = RuntimeLineDecoder()
    try require(decoder.append(Data("{\"type\":\"agent_".utf8)).isEmpty, "partial RPC frame was emitted")
    let lines = decoder.append(Data("start\"}\n{\"type\":\"agent_end\"}\n".utf8))
    try require(lines.count == 2, "newline decoder did not emit both RPC frames")

    print("Native host persistence and session probe passed")
} catch {
    fputs("Native host persistence and session probe failed: \(error)\n", stderr)
    exit(1)
}

do {
    // PATH augmentation for Finder-launched runtime discovery (G1).
    let home = FileManager.default.homeDirectoryForCurrentUser.path
    let minimal = "/usr/bin:/bin:/usr/sbin:/sbin"
    let augmented = RuntimeSupervisor.augmentedPath(minimal)
    let parts = augmented.split(separator: ":").map(String.init)

    // Common toolchain dirs are prepended so a Finder minimal PATH can find node/python.
    try require(parts.contains("/opt/homebrew/bin"), "augmentedPath did not add Homebrew bin")
    try require(parts.contains("/usr/local/bin"), "augmentedPath did not add /usr/local/bin")
    try require(parts.contains("\(home)/.local/bin"), "augmentedPath did not add per-user bin")
    // The inherited PATH is preserved as the tail.
    try require(augmented.hasSuffix(minimal), "augmentedPath did not preserve the inherited PATH tail")
    // Prepended dirs come before the inherited minimal PATH.
    if let brew = parts.firstIndex(of: "/opt/homebrew/bin"), let usrbin = parts.firstIndex(of: "/usr/bin") {
        try require(brew < usrbin, "augmentedPath did not prepend toolchain dirs ahead of the inherited PATH")
    } else {
        throw ProbeFailure.assertion("augmentedPath missing expected entries")
    }
    // No duplicates: an already-present dir is not added twice.
    let withHomebrew = RuntimeSupervisor.augmentedPath("/opt/homebrew/bin:\(minimal)")
    let homebrewCount = withHomebrew.split(separator: ":").filter { $0 == "/opt/homebrew/bin" }.count
    try require(homebrewCount == 1, "augmentedPath duplicated an already-present directory")

    print("Runtime PATH augmentation probe passed")
} catch {
    fputs("Runtime PATH augmentation probe failed: \(error)\n", stderr)
    exit(1)
}
