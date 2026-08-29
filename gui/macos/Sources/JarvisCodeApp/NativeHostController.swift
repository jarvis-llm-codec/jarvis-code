import AppKit
import UniformTypeIdentifiers
import WebKit

final class NativeHostController: NSViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private let rendererURL: URL
    private let rendererRoot: URL
    private let workspaceStore: WorkspaceStore
    private let runtime: RuntimeSupervisor
    private let gitReviewService: GitReviewService
    private let artifactPreviewService: ArtifactPreviewService
    private let gitWorktreeService: GitWorktreeService
    private let accountScanner: AccountScannerService
    private let memoryService: MemoryService
    private let roleModelService: RoleModelService
    private let attachmentService = AttachmentService()
    private let ideFileService = IdeFileService()
    private let browserService = BrowserService()
    private let reviewQueue = DispatchQueue(label: "com.jarvis-code.native-review", qos: .userInitiated)
    private var webView: WKWebView!
    private var selectedProjectURL: URL?
    private var selectedThreadId: String?

    init(
        rendererURL: URL,
        workspaceStore: WorkspaceStore = WorkspaceStore(),
        runtime: RuntimeSupervisor = RuntimeSupervisor(),
        gitReviewService: GitReviewService = GitReviewService(),
        artifactPreviewService: ArtifactPreviewService = ArtifactPreviewService(),
        gitWorktreeService: GitWorktreeService = GitWorktreeService()
    ) {
        self.rendererURL = rendererURL.standardizedFileURL
        rendererRoot = rendererURL.deletingLastPathComponent().standardizedFileURL
        self.workspaceStore = workspaceStore
        self.runtime = runtime
        self.gitReviewService = gitReviewService
        self.artifactPreviewService = artifactPreviewService
        self.gitWorktreeService = gitWorktreeService
        self.accountScanner = AccountScannerService()
        self.memoryService = MemoryService()
        self.roleModelService = RoleModelService()
        super.init(nibName: nil, bundle: nil)
        configureRuntimeCallbacks()
        refreshSelection()
        browserService.onPage = { [weak self] page in
            DispatchQueue.main.async {
                self?.post([
                    "type": "browser.page",
                    "tabId": page.tabId,
                    "url": page.url,
                    "title": page.title,
                    "loading": page.loading,
                    "canGoBack": page.canGoBack,
                    "canGoForward": page.canGoForward,
                    "error": page.error as Any,
                ])
            }
        }
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    override func loadView() {
        let configuration = WKWebViewConfiguration()
        configuration.userContentController.add(self, name: "jarvisHost")
        configuration.defaultWebpagePreferences.allowsContentJavaScript = true
        webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.setValue(false, forKey: "drawsBackground")
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        webView.loadFileURL(rendererURL, allowingReadAccessTo: rendererRoot)
    }

    deinit {
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "jarvisHost")
        runtime.stop()
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "jarvisHost" else { return }
        do {
            let command = try HostCommandDecoder.decode(message.body)
            // Opening the native folder picker is user-paced and can legitimately
            // take longer than the renderer command timeout. Acknowledgement here
            // means that the host accepted the command; workspace.snapshot or
            // host.error carries the eventual outcome.
            if command.type == .projectChoose {
                post(["type": "host.ack", "commandId": command.id])
                // Return to the WebKit run loop before presenting NSOpenPanel.
                // This keeps the host acknowledgement and the user-paced panel
                // on separate turns even when WebKit is still draining the
                // incoming script-message callback.
                DispatchQueue.main.async { [weak self] in
                    guard let self else { return }
                    do {
                        try self.execute(command)
                    } catch {
                        self.postHostError(
                            commandId: command.id,
                            code: "host-command-failed",
                            message: error.localizedDescription,
                            recoverable: true
                        )
                    }
                }
                return
            }
            if command.type == .reviewRefresh || command.type == .reviewRevert {
                try executeReview(command)
                return
            }
            if [.artifactRefresh, .artifactLoad, .artifactReveal, .artifactOpen].contains(command.type) {
                try executeArtifact(command)
                return
            }
            if command.type == .orchestrationRefresh {
                try executeOrchestration(command)
                return
            }
            try execute(command)
            post(["type": "host.ack", "commandId": command.id])
        } catch let validation as HostCommandValidationError {
            postHostError(commandId: commandId(from: message.body), code: "invalid-command", message: describe(validation), recoverable: true)
        } catch let settingsError as RuntimeSettingsSupervisorError {
            postHostError(commandId: commandId(from: message.body), code: settingsError.code,
                          message: settingsError.localizedDescription, recoverable: true)
        } catch let compactionError as RuntimeCompactionError {
            postHostError(commandId: commandId(from: message.body), code: compactionError.code,
                          message: compactionError.localizedDescription, recoverable: true)
        } catch let bashError as RuntimeBashError {
            postHostError(commandId: commandId(from: message.body), code: bashError.code,
                          message: bashError.localizedDescription, recoverable: true)
        } catch let htmlError as RuntimeHtmlExportError {
            postHostError(commandId: commandId(from: message.body), code: htmlError.code,
                          message: htmlError.localizedDescription, recoverable: true)
        } catch let forkMessagesError as RuntimeForkMessagesError {
            postHostError(commandId: commandId(from: message.body), code: forkMessagesError.code,
                          message: forkMessagesError.localizedDescription, recoverable: true)
        } catch let commandsError as RuntimeCommandsError {
            postHostError(commandId: commandId(from: message.body), code: commandsError.code,
                          message: commandsError.localizedDescription, recoverable: true)
        } catch let exportError as RuntimeLogExportError {
            let code: String
            switch exportError {
            case .unavailable: code = "runtime-log-export-unavailable"
            case .scope: code = "runtime-log-export-scope"
            }
            postHostError(commandId: commandId(from: message.body), code: code, message: exportError.localizedDescription, recoverable: true)
        } catch {
            postHostError(commandId: commandId(from: message.body), code: "host-command-failed", message: error.localizedDescription, recoverable: true)
        }
    }

    private func execute(_ command: HostCommand) throws {
        switch command.type {
        case .projectChoose:
            chooseProject(commandId: command.id)
        case .accountsDetect:
            emitAccountsSnapshot(accountScanner.detect())
        case .accountsRegister:
            guard let provider = command.provider, let source = command.source else {
                throw HostCommandValidationError.missingField("provider")
            }
            emitAccountsSnapshot(accountScanner.register(provider: provider, source: source))
        case .memoryRefresh:
            guard let projectId = command.projectId else { throw WorkspaceStoreError.projectNotFound }
            handleMemoryRefresh(projectId: projectId)
        case .memoryUpdateSection:
            guard let projectId = command.projectId, let field = command.field, let value = command.value else {
                throw HostCommandValidationError.missingField("field")
            }
            handleMemoryUpdateSection(projectId: projectId, field: field, value: value)
        case .memoryRecall:
            guard let projectId = command.projectId, let query = command.query else {
                throw HostCommandValidationError.missingField("query")
            }
            handleMemoryRecall(projectId: projectId, query: query)
        case .runtimeRoleModelsRefresh:
            guard let projectId = command.projectId, let threadId = command.threadId else {
                throw HostCommandValidationError.missingField("projectId")
            }
            handleRoleModelsRefresh(projectId: projectId, threadId: threadId)
        case .runtimeRoleModelsSetModel:
            guard let projectId = command.projectId, let threadId = command.threadId,
                  let role = command.role, let provider = command.provider, let modelId = command.modelId else {
                throw HostCommandValidationError.missingField("role")
            }
            handleRoleModelsSetModel(projectId: projectId, threadId: threadId, role: role, provider: provider, modelId: modelId)
        case .attachmentsPick:
            emitAttachmentsSnapshot(attachmentService.pick())
        case .attachmentsRemove:
            guard let attachmentId = command.attachmentId else { throw HostCommandValidationError.missingField("attachmentId") }
            emitAttachmentsSnapshot(attachmentService.remove(id: attachmentId))
        case .attachmentsClear:
            emitAttachmentsSnapshot(attachmentService.clear())
        case .ideTreeRefresh:
            guard let projectId = command.projectId else { throw HostCommandValidationError.missingField("projectId") }
            handleIdeTreeRefresh(projectId: projectId)
        case .ideOpen:
            guard let projectId = command.projectId, let nodeId = command.nodeId else { throw HostCommandValidationError.missingField("nodeId") }
            handleIdeOpen(projectId: projectId, nodeId: nodeId)
        case .ideSave:
            guard let projectId = command.projectId, let documentId = command.documentId, let text = command.text else { throw HostCommandValidationError.missingField("documentId") }
            handleIdeSave(projectId: projectId, documentId: documentId, text: text)
        case .ideRun:
            guard let projectId = command.projectId, let threadId = command.threadId, let nodeId = command.nodeId else { throw HostCommandValidationError.missingField("nodeId") }
            handleIdeRun(projectId: projectId, threadId: threadId, nodeId: nodeId)
        case .browserOpen:
            guard let url = command.url else { throw HostCommandValidationError.missingField("url") }
            DispatchQueue.main.async { [weak self] in self?.browserService.open(url: url) }
        case .browserNavigate:
            guard let tabId = command.tabId, let url = command.url else { throw HostCommandValidationError.missingField("url") }
            DispatchQueue.main.async { [weak self] in self?.browserService.navigate(tabId: tabId, url: url) }
        case .browserBack:
            guard let tabId = command.tabId else { throw HostCommandValidationError.missingField("tabId") }
            DispatchQueue.main.async { [weak self] in self?.browserService.back(tabId: tabId) }
        case .browserForward:
            guard let tabId = command.tabId else { throw HostCommandValidationError.missingField("tabId") }
            DispatchQueue.main.async { [weak self] in self?.browserService.forward(tabId: tabId) }
        case .browserReload:
            guard let tabId = command.tabId else { throw HostCommandValidationError.missingField("tabId") }
            DispatchQueue.main.async { [weak self] in self?.browserService.reload(tabId: tabId) }
        case .browserClose:
            guard let tabId = command.tabId else { throw HostCommandValidationError.missingField("tabId") }
            DispatchQueue.main.async { [weak self] in self?.browserService.close(tabId: tabId) }
        case .projectSelect:
            guard let projectId = command.projectId else { throw WorkspaceStoreError.projectNotFound }
            try selectProject(projectId: projectId)
        case .projectRename:
            guard let projectId = command.projectId else { throw WorkspaceStoreError.projectNotFound }
            renameProject(projectId: projectId)
        case .projectRemove:
            guard let projectId = command.projectId else { throw WorkspaceStoreError.projectNotFound }
            removeProject(projectId: projectId)
        case .projectReveal:
            guard let projectId = command.projectId else { throw WorkspaceStoreError.projectNotFound }
            try revealProject(projectId: projectId)
        case .threadCreate:
            guard let projectId = command.projectId else { throw WorkspaceStoreError.projectNotFound }
            try createThread(projectId: projectId)
        case .threadSelect:
            guard let threadId = command.threadId else { throw WorkspaceStoreError.threadNotFound }
            try selectThread(threadId: threadId)
        case .threadSetApprovalPolicy:
            guard let projectId = command.projectId,
                  let threadId = command.threadId,
                  let policy = command.policy
            else { throw HostCommandValidationError.missingField("policy") }
            try setApprovalPolicy(projectId: projectId, threadId: threadId, policy: policy)
        case .runtimeStart:
            try startRuntime(command)
        case .runtimeStop:
            runtime.stop()
        case .runtimePrompt:
            guard let text = command.text else { throw HostCommandValidationError.missingField("text") }
            try sendPrompt(text, delivery: command.delivery)
        case .runtimeAbort:
            try runtime.abort()
        case .runtimeCompact:
            try requireSelectedRuntimeScope(command)
            try runtime.compact(customInstructions: command.customInstructions, commandId: command.id)
        case .runtimeBash:
            try requireSelectedRuntimeScope(command)
            guard let bashCommand = command.command else { throw HostCommandValidationError.missingField("command") }
            try runtime.executeBash(bashCommand, commandId: command.id)
        case .runtimeBashAbort:
            try requireSelectedRuntimeScope(command)
            try runtime.abortBash()
        case .runtimeStatsRefresh:
            try requireSelectedRuntimeScope(command)
            try runtime.refreshStats(commandId: command.id)
        case .runtimeLastAssistantTextRefresh:
            try requireSelectedRuntimeScope(command)
            try runtime.refreshLastAssistantText(commandId: command.id)
        case .runtimeForkMessages:
            try requireSelectedRuntimeScope(command)
            try runtime.refreshForkMessages(commandId: command.id)
        case .runtimeCommandsRefresh:
            try requireSelectedRuntimeScope(command)
            try runtime.refreshCommands(commandId: command.id)
        case .runtimeNewSession:
            try requireSelectedRuntimeScope(command)
            try runtime.newSession(commandId: command.id)
        case .runtimeClone:
            try requireSelectedRuntimeScope(command)
            try runtime.cloneSession(commandId: command.id)
        case .runtimeFork:
            try requireSelectedRuntimeScope(command)
            guard let entryId = command.entryId else { throw HostCommandValidationError.missingField("entryId") }
            try runtime.forkSession(entryId: entryId, commandId: command.id)
        case .runtimeExportHtml:
            try exportRuntimeHtml(command)
        case .runtimeRetrySetAuto:
            try requireSelectedRuntimeScope(command)
            guard let enabled = command.retryEnabled else {
                throw HostCommandValidationError.missingField("enabled")
            }
            try runtime.setAutoRetry(enabled: enabled)
        case .runtimeRetryAbort:
            try requireSelectedRuntimeScope(command)
            try runtime.abortRetry()
        case .runtimeQueueSetSteeringMode:
            try requireSelectedRuntimeScope(command)
            guard let mode = command.queueMode else {
                throw HostCommandValidationError.missingField("mode")
            }
            try runtime.setSteeringMode(mode, commandId: command.id)
        case .runtimeQueueSetFollowUpMode:
            try requireSelectedRuntimeScope(command)
            guard let mode = command.queueMode else {
                throw HostCommandValidationError.missingField("mode")
            }
            try runtime.setFollowUpMode(mode, commandId: command.id)
        case .runtimeCompactionSetAuto:
            try requireSelectedRuntimeScope(command)
            guard let enabled = command.compactionEnabled else {
                throw HostCommandValidationError.missingField("enabled")
            }
            try runtime.setAutoCompaction(enabled: enabled, commandId: command.id)
        case .runtimeRespondToExtension:
            guard let requestId = command.requestId, let response = command.response else {
                throw HostCommandValidationError.missingField("response")
            }
            try runtime.respondToExtension(requestId: requestId, response: response)
        case .runtimeSettingsRefresh:
            try requireSelectedRuntimeScope(command)
            try runtime.refreshSettings(commandId: command.id)
        case .runtimeSettingsSetModel:
            try requireSelectedRuntimeScope(command)
            guard let provider = command.provider, let modelId = command.modelId else {
                throw HostCommandValidationError.missingField("modelId")
            }
            try runtime.setModel(provider: provider, modelId: modelId, commandId: command.id)
        case .runtimeSettingsCycleModel:
            try requireSelectedRuntimeScope(command)
            try runtime.cycleModel(commandId: command.id)
        case .runtimeSettingsCycleThinkingLevel:
            try requireSelectedRuntimeScope(command)
            try runtime.cycleThinkingLevel(commandId: command.id)
        case .runtimeSettingsSetThinkingLevel:
            try requireSelectedRuntimeScope(command)
            guard let level = command.thinkingLevel else {
                throw HostCommandValidationError.missingField("level")
            }
            try runtime.setThinkingLevel(level, commandId: command.id)
        case .runtimeExportLog:
            try exportRuntimeLog(command)
        case .reviewRefresh, .reviewRevert, .artifactRefresh, .artifactLoad, .artifactReveal, .artifactOpen, .orchestrationRefresh:
            throw HostCommandValidationError.invalidField("type")
        case .inspectorOpenExternal:
            guard let rawURL = command.url, let url = URL(string: rawURL), isAllowedExternalURL(url) else {
                throw HostCommandValidationError.invalidField("url")
            }
            NSWorkspace.shared.open(url)
        }
    }

    private func requireSelectedRuntimeScope(_ command: HostCommand) throws {
        guard let requestedProjectId = command.projectId,
              let requestedThreadId = command.threadId
        else { throw HostCommandValidationError.missingField("threadId") }
        let snapshot = workspaceStore.snapshot()
        guard snapshot.selectedProjectId == requestedProjectId,
              snapshot.selectedThreadId == requestedThreadId,
              selectedThreadId == requestedThreadId
        else { throw RuntimeSettingsSupervisorError.scope }
        guard let selectedProjectURL else { throw RuntimeSettingsSupervisorError.unavailable }
        guard runtimeSettingsScopeMatches(
            selectedProjectId: snapshot.selectedProjectId,
            storedSelectedThreadId: snapshot.selectedThreadId,
            controllerSelectedThreadId: selectedThreadId,
            requestedProjectId: requestedProjectId,
            requestedThreadId: requestedThreadId,
            runtimeOwnsScope: runtime.matches(projectURL: selectedProjectURL, threadId: requestedThreadId)
        ) else { throw RuntimeSettingsSupervisorError.unavailable }
    }

    private func executeReview(_ command: HostCommand) throws {
        guard let projectId = command.projectId else { throw HostCommandValidationError.missingField("projectId") }
        let snapshot = workspaceStore.snapshot()
        guard snapshot.selectedProjectId == projectId, let projectURL = selectedProjectURL else {
            throw HostCommandValidationError.invalidField("projectId")
        }

        if command.type == .reviewRevert {
            guard let path = command.path else { throw HostCommandValidationError.missingField("path") }
            let alert = NSAlert()
            alert.alertStyle = .warning
            alert.messageText = "Revert \(path)?"
            alert.informativeText = "This restores the selected tracked file to HEAD, or removes it if it is untracked. Other files are not changed."
            alert.addButton(withTitle: "Revert File")
            alert.addButton(withTitle: "Cancel")
            guard alert.runModal() == .alertFirstButtonReturn else {
                post(["type": "host.ack", "commandId": command.id])
                return
            }
            performReviewWork(command: command) { [gitReviewService] in
                try gitReviewService.revert(projectURL: projectURL, path: path)
                return try gitReviewService.snapshot(projectURL: projectURL, projectId: projectId)
            }
            return
        }

        performReviewWork(command: command) { [gitReviewService] in
            try gitReviewService.snapshot(projectURL: projectURL, projectId: projectId)
        }
    }

    private func executeOrchestration(_ command: HostCommand) throws {
        guard let projectId = command.projectId,
              let threadId = command.threadId
        else { throw HostCommandValidationError.missingField("threadId") }
        let snapshot = workspaceStore.snapshot()
        guard snapshot.selectedProjectId == projectId,
              snapshot.selectedThreadId == threadId,
              selectedThreadId == threadId,
              let projectURL = selectedProjectURL
        else { throw HostCommandValidationError.invalidField("projectId") }

        reviewQueue.async { [weak self, gitWorktreeService] in
            guard let self else { return }
            do {
                let worktrees = try gitWorktreeService.worktrees(projectURL: projectURL)
                let activeRuntime = self.runtime.matches(projectURL: projectURL, threadId: threadId) ? [
                    "projectPath": projectURL.path,
                    "threadId": threadId,
                    "worktreePath": projectURL.path,
                ] : nil
                let payload = GitWorktreeSnapshot(
                    projectId: projectId,
                    threadId: threadId,
                    selectedPath: projectURL.path,
                    worktrees: worktrees,
                    activeRuntime: activeRuntime
                ).eventPayload
                DispatchQueue.main.async { [weak self] in
                    guard let self else { return }
                    guard self.workspaceStore.snapshot().selectedProjectId == projectId,
                          self.workspaceStore.snapshot().selectedThreadId == threadId,
                          self.selectedThreadId == threadId,
                          self.selectedProjectURL?.standardizedFileURL == projectURL.standardizedFileURL
                    else { return }
                    self.post(payload)
                    self.post(["type": "host.ack", "commandId": command.id])
                }
            } catch {
                DispatchQueue.main.async { [weak self] in
                    self?.postHostError(
                        commandId: command.id,
                        code: "orchestration-refresh-failed",
                        message: error.localizedDescription,
                        recoverable: true,
                        projectPath: projectURL.path,
                        threadId: threadId
                    )
                }
            }
        }
    }

    private func exportRuntimeHtml(_ command: HostCommand) throws {
        try requireSelectedRuntimeScope(command)
        guard let projectURL = selectedProjectURL else { throw RuntimeHtmlExportError.unavailable }
        let panel = NSSavePanel()
        panel.title = "Export session HTML"
        panel.nameFieldStringValue = "jarvis-session-\(command.threadId ?? "session").html"
        panel.allowedContentTypes = [.html]
        panel.canCreateDirectories = true
        panel.prompt = "Export"
        panel.directoryURL = projectURL
        guard panel.runModal() == .OK, let url = panel.url else { return }
        try runtime.exportHtml(outputPath: url.standardizedFileURL.path, commandId: command.id)
    }

    private func exportRuntimeLog(_ command: HostCommand) throws {
        guard let projectId = command.projectId,
              let threadId = command.threadId
        else { throw HostCommandValidationError.missingField("threadId") }
        let snapshot = workspaceStore.snapshot()
        guard snapshot.selectedProjectId == projectId,
              snapshot.selectedThreadId == threadId,
              selectedThreadId == threadId,
              let projectURL = selectedProjectURL
        else { throw RuntimeLogExportError.scope }

        let data = try runtime.exportRuntimeLogData(projectURL: projectURL, threadId: threadId)
        let panel = NSSavePanel()
        panel.title = "Export runtime log"
        panel.nameFieldStringValue = "jarvis-runtime-log-\(threadId).json"
        panel.allowedContentTypes = [.json]
        panel.canCreateDirectories = true
        panel.prompt = "Export"
        panel.directoryURL = projectURL
        guard panel.runModal() == .OK, let url = panel.url else { return }
        try data.write(to: url, options: .atomic)
    }

    private func executeArtifact(_ command: HostCommand) throws {
        guard let projectId = command.projectId else { throw HostCommandValidationError.missingField("projectId") }
        let snapshot = workspaceStore.snapshot()
        guard snapshot.selectedProjectId == projectId, let projectURL = selectedProjectURL else {
            throw HostCommandValidationError.invalidField("projectId")
        }

        switch command.type {
        case .artifactRefresh:
            performArtifactWork(command: command) { [artifactPreviewService] in
                try artifactPreviewService.snapshot(projectURL: projectURL, projectId: projectId).eventPayload
            }
        case .artifactLoad:
            guard let artifactId = command.artifactId else {
                throw HostCommandValidationError.missingField("artifactId")
            }
            performArtifactWork(command: command) { [artifactPreviewService] in
                try artifactPreviewService.preview(
                    projectURL: projectURL,
                    projectId: projectId,
                    artifactId: artifactId
                ).eventPayload
            }
        case .artifactReveal, .artifactOpen:
            guard let artifactId = command.artifactId else {
                throw HostCommandValidationError.missingField("artifactId")
            }
            reviewQueue.async { [weak self, artifactPreviewService] in
                guard let self else { return }
                do {
                    let fileURL = try artifactPreviewService.resolveArtifact(
                        projectURL: projectURL,
                        projectId: projectId,
                        artifactId: artifactId
                    )
                    DispatchQueue.main.async { [weak self] in
                        guard let self else { return }
                        guard self.workspaceStore.snapshot().selectedProjectId == projectId,
                              self.selectedProjectURL?.standardizedFileURL == projectURL.standardizedFileURL
                        else {
                            self.postHostError(
                                commandId: command.id,
                                code: "artifact-project-changed",
                                message: "The selected project changed before the artifact action completed.",
                                recoverable: true
                            )
                            return
                        }
                        let accessed = projectURL.startAccessingSecurityScopedResource()
                        defer { if accessed { projectURL.stopAccessingSecurityScopedResource() } }
                        if command.type == .artifactReveal {
                            NSWorkspace.shared.activateFileViewerSelecting([fileURL])
                        } else if !NSWorkspace.shared.open(fileURL) {
                            self.postHostError(
                                commandId: command.id,
                                code: "artifact-open-failed",
                                message: "macOS could not open this artifact.",
                                recoverable: true
                            )
                            return
                        }
                        self.post(["type": "host.ack", "commandId": command.id])
                    }
                } catch {
                    DispatchQueue.main.async { [weak self] in
                        self?.postArtifactError(commandId: command.id, error: error)
                    }
                }
            }
        default:
            throw HostCommandValidationError.invalidField("type")
        }
    }

    private func performArtifactWork(
        command: HostCommand,
        operation: @escaping () throws -> [String: Any]
    ) {
        reviewQueue.async { [weak self] in
            guard let self else { return }
            do {
                let event = try operation()
                DispatchQueue.main.async { [weak self] in
                    self?.post(event)
                    self?.post(["type": "host.ack", "commandId": command.id])
                }
            } catch {
                DispatchQueue.main.async { [weak self] in
                    self?.postArtifactError(commandId: command.id, error: error)
                }
            }
        }
    }

    private func postArtifactError(commandId: String, error: Error) {
        let code: String
        switch error {
        case ArtifactPreviewError.notRepository: code = "artifact-not-repository"
        case ArtifactPreviewError.invalidPath: code = "artifact-invalid-path"
        case ArtifactPreviewError.artifactNotFound: code = "artifact-not-found"
        case ArtifactPreviewError.artifactChanged: code = "artifact-changed"
        case ArtifactPreviewError.unsupportedArtifact: code = "artifact-unsupported"
        case ArtifactPreviewError.tooManyArtifacts: code = "artifact-too-many-files"
        default: code = "artifact-preview-failed"
        }
        postHostError(commandId: commandId, code: code, message: error.localizedDescription, recoverable: true)
    }

    private func performReviewWork(
        command: HostCommand,
        operation: @escaping () throws -> GitReviewSnapshot
    ) {
        reviewQueue.async { [weak self] in
            guard let self else { return }
            do {
                let snapshot = try operation()
                DispatchQueue.main.async { [weak self] in
                    self?.post(snapshot.eventPayload)
                    self?.post(["type": "host.ack", "commandId": command.id])
                }
            } catch {
                DispatchQueue.main.async { [weak self] in
                    self?.postReviewError(commandId: command.id, error: error)
                }
            }
        }
    }

    private func postReviewError(commandId: String, error: Error) {
        let code: String
        switch error {
        case GitReviewError.notRepository: code = "git-not-repository"
        case GitReviewError.invalidPath: code = "invalid-review-path"
        case GitReviewError.fileNotChanged: code = "review-file-not-changed"
        case GitReviewError.tooManyFiles: code = "review-too-many-files"
        default: code = "git-review-failed"
        }
        postHostError(
            commandId: commandId,
            code: code,
            message: error.localizedDescription,
            recoverable: true
        )
    }

    private func chooseProject(commandId: String) {
        let panel = NSOpenPanel()
        panel.title = "Add a Jarvis project"
        panel.prompt = "Add Project"
        panel.canChooseDirectories = true
        panel.canChooseFiles = false
        panel.allowsMultipleSelection = false
        panel.canCreateDirectories = true
        // Keep the user-paced picker off the command's synchronous call path.
        // The host ACK already means that the command was accepted; the
        // completion below owns the eventual folder selection outcome.
        panel.begin { [weak self] response in
            guard let self, response == .OK, let url = panel.url else { return }
            do {
                self.runtime.stop()
                let projectId = try self.workspaceStore.addProject(url)
                self.selectedProjectURL = try self.workspaceStore.resolveProject(projectId: projectId)
                self.selectedThreadId = self.workspaceStore.selectedThread()?.id
                self.emitWorkspaceSnapshot()
            } catch {
                self.postHostError(
                    commandId: commandId,
                    code: "host-command-failed",
                    message: error.localizedDescription,
                    recoverable: true
                )
            }
        }
    }

    private func selectProject(projectId: String) throws {
        guard try workspaceStore.resolveProject(projectId: projectId) != nil else {
            throw WorkspaceStoreError.invalidBookmark
        }
        runtime.stop()
        selectedProjectURL = try workspaceStore.selectProject(projectId: projectId)
        selectedThreadId = workspaceStore.selectedThread()?.id
        emitWorkspaceSnapshot()
    }

    private func renameProject(projectId: String) {
        guard let project = workspaceStore.snapshot().projects.first(where: { $0.id == projectId }) else { return }
        let input = NSTextField(string: project.name)
        input.frame = NSRect(x: 0, y: 0, width: 300, height: 24)
        let alert = NSAlert()
        alert.messageText = "Rename project"
        alert.informativeText = "This changes the name shown in Jarvis Code. It does not rename the folder."
        alert.accessoryView = input
        alert.addButton(withTitle: "Rename")
        alert.addButton(withTitle: "Cancel")
        guard alert.runModal() == .alertFirstButtonReturn else { return }
        workspaceStore.renameProject(projectId: projectId, name: input.stringValue)
        emitWorkspaceSnapshot()
    }

    private func removeProject(projectId: String) {
        guard let project = workspaceStore.snapshot().projects.first(where: { $0.id == projectId }) else { return }
        let alert = NSAlert()
        alert.alertStyle = .warning
        alert.messageText = "Remove \(project.name) from Jarvis Code?"
        alert.informativeText = "The folder and Jarvis session files remain on disk. Only this app’s saved project and thread metadata is removed."
        alert.addButton(withTitle: "Remove")
        alert.addButton(withTitle: "Cancel")
        guard alert.runModal() == .alertFirstButtonReturn else { return }
        if workspaceStore.snapshot().selectedProjectId == projectId { runtime.stop() }
        workspaceStore.removeProject(projectId: projectId)
        refreshSelection()
        emitWorkspaceSnapshot()
    }

    private func revealProject(projectId: String) throws {
        guard let url = try workspaceStore.resolveProject(projectId: projectId) else {
            throw WorkspaceStoreError.invalidBookmark
        }
        let accessed = url.startAccessingSecurityScopedResource()
        NSWorkspace.shared.activateFileViewerSelecting([url])
        if accessed { url.stopAccessingSecurityScopedResource() }
    }

    private func createThread(projectId: String) throws {
        guard workspaceStore.snapshot().selectedProjectId == projectId else {
            throw WorkspaceStoreError.projectNotFound
        }
        guard let projectURL = try workspaceStore.resolveProject(projectId: projectId) else {
            throw WorkspaceStoreError.invalidBookmark
        }
        runtime.stop()
        let thread = try workspaceStore.createThread(projectId: projectId)
        selectedProjectURL = projectURL
        selectedThreadId = thread.id
        emitWorkspaceSnapshot()
    }

    private func selectThread(threadId: String) throws {
        guard let candidate = workspaceStore.thread(threadId: threadId) else {
            throw WorkspaceStoreError.threadNotFound
        }
        guard let projectURL = try workspaceStore.resolveProject(projectId: candidate.projectId) else {
            throw WorkspaceStoreError.invalidBookmark
        }
        runtime.stop()
        let thread = try workspaceStore.selectThread(threadId: threadId)
        selectedProjectURL = projectURL
        selectedThreadId = thread.id
        emitWorkspaceSnapshot()
    }

    private func setApprovalPolicy(projectId: String, threadId: String, policy: ApprovalPolicy) throws {
        let snapshot = workspaceStore.snapshot()
        guard approvalPolicyScopeMatches(
            selectedProjectId: snapshot.selectedProjectId,
            storedSelectedThreadId: snapshot.selectedThreadId,
            controllerSelectedThreadId: selectedThreadId,
            requestedProjectId: projectId,
            requestedThreadId: threadId
        ) else { throw HostCommandValidationError.invalidField("threadId") }
        _ = try workspaceStore.setApprovalPolicy(projectId: projectId, threadId: threadId, policy: policy)
        runtime.setApprovalPolicy(policy)
        emitWorkspaceSnapshot()
    }

    private func startRuntime(_ command: HostCommand) throws {
        guard let requestedPath = command.projectPath,
              let requestedThreadId = command.threadId,
              let selectedThread = workspaceStore.selectedThread(),
              selectedThread.id == requestedThreadId,
              selectedThread.id == selectedThreadId,
              let selectedProjectURL,
              selectedProjectURL.standardizedFileURL.path == URL(fileURLWithPath: requestedPath).standardizedFileURL.path
        else {
            throw RuntimeSupervisorError.invalidProject(command.projectPath ?? "Unknown project")
        }
        workspaceStore.markThreadCheckpointActive(threadId: selectedThread.id)
        emitWorkspaceSnapshot()
        try runtime.start(
            projectURL: selectedProjectURL,
            threadId: selectedThread.id,
            sessionPath: selectedThread.sessionPath,
            approvalPolicy: selectedThread.approvalPolicy
        )
    }

    private func sendPrompt(_ text: String, delivery: PromptDelivery?) throws {
        if let selectedThreadId,
           let thread = workspaceStore.thread(threadId: selectedThreadId),
           thread.title == "New thread" {
            let title = promptTitle(text)
            workspaceStore.updateThreadTitle(threadId: selectedThreadId, title: title)
            try runtime.setSessionName(title)
            emitWorkspaceSnapshot()
        }
        try runtime.sendPrompt(text, delivery: delivery)
    }

    private func promptTitle(_ text: String) -> String {
        let oneLine = text
            .split(whereSeparator: { $0.isNewline })
            .first
            .map(String.init)?
            .trimmingCharacters(in: .whitespacesAndNewlines) ?? "New thread"
        return String(oneLine.prefix(58))
    }

    private func configureRuntimeCallbacks() {
        runtime.onStatus = { [weak self] project, threadId, status, detail in
            guard let self else { return }
            let storedStatus: WorkspaceThreadStatus
            switch status {
            case "failed": storedStatus = .failed
            case "starting", "busy", "stopping": storedStatus = .running
            default: storedStatus = .idle
            }
            self.workspaceStore.updateThreadStatus(threadId: threadId, status: storedStatus)
            self.post([
                "type": "runtime.status",
                "projectPath": project.path,
                "threadId": threadId,
                "status": status,
                "detail": detail ?? NSNull(),
            ])
            self.emitWorkspaceSnapshot()
        }
        runtime.onEvent = { [weak self] project, threadId, event in
            self?.post([
                "type": "runtime.event",
                "projectPath": project.path,
                "threadId": threadId,
                "event": event,
            ])
        }
        runtime.onStderr = { [weak self] project, threadId, line in
            self?.post([
                "type": "runtime.stderr",
                "projectPath": project.path,
                "threadId": threadId,
                "line": line,
            ])
        }
        runtime.onExit = { [weak self] project, threadId, code, expected in
            self?.post([
                "type": "runtime.exit",
                "projectPath": project.path,
                "threadId": threadId,
                "code": code.map { Int($0) as Any } ?? NSNull(),
                "expected": expected,
            ])
        }
        runtime.onSessionState = { [weak self] _, threadId, sessionId, sessionPath, sessionName in
            guard let self else { return }
            self.workspaceStore.updateThreadSession(
                threadId: threadId,
                sessionId: sessionId,
                sessionPath: sessionPath,
                sessionName: sessionName
            )
            self.emitWorkspaceSnapshot()
        }
        runtime.onLifecycle = { [weak self] _, threadId, checkpointPhase, recoveryState, recoveryReason in
            guard let self else { return }
            if let recoveryState, recoveryState == "interrupted" {
                self.workspaceStore.markThreadInterrupted(threadId: threadId, reason: recoveryReason ?? "runtime-exited")
            } else if checkpointPhase == "active" {
                self.workspaceStore.markThreadCheckpointActive(threadId: threadId)
            } else {
                self.workspaceStore.clearThreadRecovery(threadId: threadId)
            }
            self.emitWorkspaceSnapshot()
        }
        runtime.onError = { [weak self] code, message in
            self?.postHostError(commandId: nil, code: code, message: message, recoverable: true)
        }
        runtime.onRetry = { [weak self] project, threadId, snapshot in
            let event: [String: Any] = [
                "type": "runtime.retry",
                "projectPath": project.path,
                "threadId": threadId,
                "autoEnabled": snapshot.autoEnabled ?? NSNull(),
                "phase": snapshot.phase,
                "attempt": snapshot.attempt,
                "maxAttempts": snapshot.maxAttempts,
                "delayMs": snapshot.delayMs,
                "errorMessage": snapshot.errorMessage ?? NSNull(),
                "finalError": snapshot.finalError ?? NSNull(),
            ]
            self?.post(event)
        }
        runtime.onSettings = { [weak self] project, threadId, settings in
            self?.post(settings.event(projectPath: project.path, threadId: threadId))
        }
        runtime.onStats = { [weak self] project, threadId, stats in
            var event = stats.eventPayload
            event["projectPath"] = project.path
            event["threadId"] = threadId
            self?.post(event)
        }
        runtime.onLastAssistantText = { [weak self] project, threadId, snapshot in
            var event = snapshot.eventPayload
            event["projectPath"] = project.path
            event["threadId"] = threadId
            self?.post(event)
        }
        runtime.onForkMessages = { [weak self] project, threadId, messages in
            self?.post([
                "type": "runtime.forkMessages",
                "projectPath": project.path,
                "threadId": threadId,
                "messages": messages,
            ])
        }
        runtime.onCommands = { [weak self] project, threadId, commands in
            self?.post([
                "type": "runtime.commands",
                "projectPath": project.path,
                "threadId": threadId,
                "commands": commands,
            ])
        }
        runtime.onCloneSession = { [weak self] project, threadId, commandId, cancelled, success in
            guard let self else { return }
            if success {
                self.post([
                    "type": "host.ack",
                    "commandId": commandId,
                    "data": ["cancelled": cancelled],
                ])
            } else {
                self.postHostError(
                    commandId: commandId,
                    code: "runtime-clone-failed",
                    message: "Jarvis rejected the session clone request.",
                    recoverable: true,
                    projectPath: project.path,
                    threadId: threadId
                )
            }
        }
        runtime.onForkSession = { [weak self] project, threadId, commandId, cancelled, success in
            guard let self else { return }
            if success {
                self.post([
                    "type": "host.ack",
                    "commandId": commandId,
                    "data": ["cancelled": cancelled],
                ])
            } else {
                self.postHostError(
                    commandId: commandId,
                    code: "runtime-fork-failed",
                    message: "Jarvis rejected the session fork request.",
                    recoverable: true,
                    projectPath: project.path,
                    threadId: threadId
                )
            }
        }
        runtime.onNewSession = { [weak self] project, threadId, commandId, cancelled, success in
            guard let self else { return }
            if success {
                self.post([
                    "type": "host.ack",
                    "commandId": commandId,
                    "data": ["cancelled": cancelled],
                ])
            } else {
                self.postHostError(
                    commandId: commandId,
                    code: "runtime-new-session-failed",
                    message: "Jarvis rejected the new session request.",
                    recoverable: true,
                    projectPath: project.path,
                    threadId: threadId
                )
            }
        }
        runtime.onHtmlExport = { [weak self] project, threadId, commandId, path, success in
            guard let self else { return }
            if success, let path {
                self.post(["type": "host.ack", "commandId": commandId, "data": ["path": path]])
            } else {
                self.postHostError(
                    commandId: commandId,
                    code: "runtime-html-export-rpc-failed",
                    message: "Jarvis rejected the HTML export request.",
                    recoverable: true,
                    projectPath: project.path,
                    threadId: threadId
                )
            }
        }
        runtime.onSettingsError = { [weak self] project, threadId, commandId, code, message in
            self?.postHostError(
                commandId: commandId,
                code: code,
                message: message,
                recoverable: true,
                projectPath: project.path,
                threadId: threadId
            )
        }
        runtime.onCompaction = { [weak self] project, threadId, commandId, success in
            guard let self else { return }
            if success {
                self.post(["type": "host.ack", "commandId": commandId])
            } else {
                self.postHostError(
                    commandId: commandId,
                    code: "runtime-compact-rpc-failed",
                    message: "Jarvis rejected the context compaction request.",
                    recoverable: true,
                    projectPath: project.path,
                    threadId: threadId
                )
            }
        }
        runtime.onBash = { [weak self] project, threadId, commandId, result, success in
            guard let self else { return }
            if success, let result {
                self.post([
                    "type": "host.ack",
                    "commandId": commandId,
                    "data": [
                        "output": result.output,
                        "exitCode": result.exitCode.map { $0 as Any } ?? NSNull(),
                        "cancelled": result.cancelled,
                        "truncated": result.truncated,
                    ],
                ])
            } else {
                self.postHostError(
                    commandId: commandId,
                    code: "runtime-bash-rpc-failed",
                    message: "Jarvis rejected the bash command.",
                    recoverable: true,
                    projectPath: project.path,
                    threadId: threadId
                )
            }
        }
    }

    private func refreshSelection() {
        let snapshot = workspaceStore.snapshot()
        selectedThreadId = snapshot.selectedThreadId
        if let selectedProjectId = snapshot.selectedProjectId {
            selectedProjectURL = try? workspaceStore.resolveProject(projectId: selectedProjectId)
        } else {
            selectedProjectURL = nil
        }
    }

    private func handleMemoryRefresh(projectId: String) {
        let snapshot = workspaceStore.snapshot()
        guard snapshot.selectedProjectId == projectId, let projectURL = selectedProjectURL else {
            // Unknown/unselected project: report an empty, not-present snapshot.
            emitMemorySnapshot(projectId: projectId, loading: false, present: false,
                               projectName: nil, updatedAt: nil, path: nil, sections: [], warnings: [])
            return
        }
        let mem = memoryService.readSnapshot(projectURL: projectURL)
        emitMemorySnapshot(projectId: projectId, loading: false, present: mem.present,
                           projectName: mem.projectName, updatedAt: mem.updatedAt, path: mem.path,
                           sections: mem.sections, warnings: mem.warnings)
    }

    private func handleMemoryUpdateSection(projectId: String, field: String, value: String) {
        let snapshot = workspaceStore.snapshot()
        guard snapshot.selectedProjectId == projectId, let projectURL = selectedProjectURL else {
            emitMemorySnapshot(projectId: projectId, loading: false, present: false,
                               projectName: nil, updatedAt: nil, path: nil, sections: [], warnings: [])
            return
        }
        let projectPath = projectURL.path
        reviewQueue.async { [weak self, memoryService] in
            guard let self else { return }
            do {
                _ = try memoryService.updateSection(projectPath: projectPath, field: field, value: value)
                // Re-read the file the sidecar just rewrote and re-emit.
                let mem = memoryService.readSnapshot(projectURL: projectURL)
                DispatchQueue.main.async { [weak self] in
                    guard let self else { return }
                    guard self.workspaceStore.snapshot().selectedProjectId == projectId,
                          self.selectedProjectURL?.standardizedFileURL == projectURL.standardizedFileURL
                    else { return }
                    self.emitMemorySnapshot(projectId: projectId, loading: false, present: mem.present,
                                            projectName: mem.projectName, updatedAt: mem.updatedAt, path: mem.path,
                                            sections: mem.sections, warnings: mem.warnings)
                }
            } catch {
                DispatchQueue.main.async { [weak self] in
                    self?.post([
                        "type": "host.error",
                        "code": "memory-update-failed",
                        "message": "Failed to update JARVIS.md via sidecar: \(error)",
                        "recoverable": true,
                    ])
                }
            }
        }
    }

    private func handleMemoryRecall(projectId: String, query: String) {
        let snapshot = workspaceStore.snapshot()
        guard snapshot.selectedProjectId == projectId, selectedProjectURL != nil else {
            emitMemoryRecall(projectId: projectId, query: query, text: "", fragments: [], confidence: "NONE")
            return
        }
        reviewQueue.async { [weak self, memoryService] in
            guard let self else { return }
            do {
                let result = try memoryService.recall(query: query)
                DispatchQueue.main.async { [weak self] in
                    guard let self else { return }
                    guard self.workspaceStore.snapshot().selectedProjectId == projectId else { return }
                    self.emitMemoryRecall(projectId: projectId, query: result.query, text: result.text,
                                          fragments: result.fragments, confidence: result.confidence)
                }
            } catch {
                DispatchQueue.main.async { [weak self] in
                    self?.emitMemoryRecall(projectId: projectId, query: query, text: "", fragments: [], confidence: "NONE")
                }
            }
        }
    }

    private func emitMemorySnapshot(projectId: String, loading: Bool, present: Bool,
                                    projectName: String?, updatedAt: Double?, path: String?,
                                    sections: [MemoryService.Section], warnings: [String]) {
        var payload: [String: Any] = [
            "type": "memory.snapshot",
            "projectId": projectId,
            "loading": loading,
            "present": present,
            "sections": sections.map { ["field": $0.field, "title": $0.title, "body": $0.body] },
            "warnings": warnings,
        ]
        if let projectName { payload["projectName"] = projectName }
        if let updatedAt { payload["updatedAt"] = Int(updatedAt) }
        if let path { payload["path"] = path }
        post(payload)
    }

    private func emitMemoryRecall(projectId: String, query: String, text: String,
                                  fragments: [[String: Any]], confidence: String) {
        post([
            "type": "memory.recall.result",
            "projectId": projectId,
            "result": [
                "query": query,
                "text": text,
                "fragments": fragments,
                "confidence": confidence,
            ],
        ])
    }

    private func handleRoleModelsRefresh(projectId: String, threadId: String) {
        let snapshot = workspaceStore.snapshot()
        guard snapshot.selectedProjectId == projectId, let projectURL = selectedProjectURL else { return }
        let projectPath = projectURL.path
        reviewQueue.async { [weak self, roleModelService] in
            guard let self else { return }
            do {
                let snap = try roleModelService.snapshot()
                DispatchQueue.main.async { [weak self] in
                    guard let self else { return }
                    guard self.workspaceStore.snapshot().selectedProjectId == projectId else { return }
                    self.emitRoleModelsSnapshot(projectPath: projectPath, threadId: threadId, snapshot: snap, applying: false)
                }
            } catch {
                DispatchQueue.main.async { [weak self] in
                    self?.post([
                        "type": "host.error",
                        "code": "role-models-refresh-failed",
                        "message": "Failed to read role-model catalog from sidecar: \(error)",
                        "recoverable": true,
                        "projectPath": projectPath,
                        "threadId": threadId,
                    ])
                }
            }
        }
    }

    private func handleRoleModelsSetModel(projectId: String, threadId: String, role: String, provider: String, modelId: String) {
        let snapshot = workspaceStore.snapshot()
        guard snapshot.selectedProjectId == projectId, let projectURL = selectedProjectURL else { return }
        let projectPath = projectURL.path
        reviewQueue.async { [weak self, roleModelService] in
            guard let self else { return }
            do {
                _ = try roleModelService.setModel(role: role, provider: provider, modelId: modelId)
                let snap = try roleModelService.snapshot()
                DispatchQueue.main.async { [weak self] in
                    guard let self else { return }
                    guard self.workspaceStore.snapshot().selectedProjectId == projectId else { return }
                    self.emitRoleModelsSnapshot(projectPath: projectPath, threadId: threadId, snapshot: snap, applying: false)
                }
            } catch {
                DispatchQueue.main.async { [weak self] in
                    self?.post([
                        "type": "host.error",
                        "code": "role-models-apply-failed",
                        "message": "Failed to apply role model via sidecar: \(error)",
                        "recoverable": true,
                        "projectPath": projectPath,
                        "threadId": threadId,
                    ])
                }
            }
        }
    }

    private func emitRoleModelsSnapshot(projectPath: String, threadId: String,
                                        snapshot: RoleModelService.Snapshot, applying: Bool) {
        let models: [[String: Any]] = snapshot.availableModels.map {
            ["provider": $0.provider, "id": $0.id, "name": $0.name, "reasoning": $0.reasoning,
             "supportedThinkingLevels": ["low", "medium", "high"]]
        }
        let slots: [[String: Any]] = snapshot.slots.map { slot in
            var payload: [String: Any] = ["role": slot.role]
            if let cur = slot.current {
                payload["currentModel"] = ["provider": cur.provider, "id": cur.id, "name": cur.name, "reasoning": cur.reasoning]
            }
            return payload
        }
        post([
            "type": "runtime.roleModels.snapshot",
            "projectPath": projectPath,
            "threadId": threadId,
            "slots": slots,
            "availableModels": models,
            "applying": applying,
        ])
    }

    private func handleIdeTreeRefresh(projectId: String) {
        let snapshot = workspaceStore.snapshot()
        guard snapshot.selectedProjectId == projectId, let projectURL = selectedProjectURL else {
            post(["type": "ide.tree", "projectId": projectId, "loading": false, "roots": []]); return
        }
        reviewQueue.async { [weak self, ideFileService] in
            guard let self else { return }
            let roots = ideFileService.tree(projectRoot: projectURL)
            DispatchQueue.main.async { [weak self] in
                guard let self, self.workspaceStore.snapshot().selectedProjectId == projectId else { return }
                self.post(["type": "ide.tree", "projectId": projectId, "loading": false, "roots": roots.map(Self.ideNodePayload)])
            }
        }
    }

    private func handleIdeOpen(projectId: String, nodeId: String) {
        guard workspaceStore.snapshot().selectedProjectId == projectId, let projectURL = selectedProjectURL else { return }
        reviewQueue.async { [weak self, ideFileService] in
            guard let self else { return }
            guard let doc = ideFileService.open(nodeId: nodeId, projectRoot: projectURL) else { return }
            DispatchQueue.main.async { [weak self] in
                guard let self, self.workspaceStore.snapshot().selectedProjectId == projectId else { return }
                self.post([
                    "type": "ide.document", "projectId": projectId,
                    "id": doc.id, "name": doc.name, "language": doc.language, "text": doc.text,
                    "truncated": doc.truncated, "readonly": doc.readonly, "byteSize": doc.byteSize,
                ])
            }
        }
    }

    private func handleIdeSave(projectId: String, documentId: String, text: String) {
        guard workspaceStore.snapshot().selectedProjectId == projectId, let projectURL = selectedProjectURL else { return }
        reviewQueue.async { [weak self, ideFileService] in
            guard let self else { return }
            do {
                try ideFileService.save(documentId: documentId, text: text, projectRoot: projectURL)
                DispatchQueue.main.async { [weak self] in
                    guard let self, self.workspaceStore.snapshot().selectedProjectId == projectId else { return }
                    // Re-emit the saved document so the editor clears its dirty state.
                    self.post([
                        "type": "ide.document", "projectId": projectId,
                        "id": documentId, "name": (projectURL.lastPathComponent), "language": "text", "text": text,
                        "truncated": false, "readonly": false, "byteSize": text.utf8.count,
                    ])
                }
            } catch {
                DispatchQueue.main.async { [weak self] in
                    self?.post(["type": "host.error", "code": "ide-save-failed", "message": "IDE save failed: \(error)", "recoverable": true])
                }
            }
        }
    }

    private func handleIdeRun(projectId: String, threadId: String, nodeId: String) {
        guard workspaceStore.snapshot().selectedProjectId == projectId, let projectURL = selectedProjectURL else { return }
        reviewQueue.async { [weak self, ideFileService] in
            guard let self else { return }
            let result = ideFileService.run(nodeId: nodeId, projectRoot: projectURL)
            DispatchQueue.main.async { [weak self] in
                guard let self, self.workspaceStore.snapshot().selectedProjectId == projectId else { return }
                self.post([
                    "type": "ide.runResult", "projectId": projectId, "threadId": threadId, "nodeId": nodeId,
                    "output": result?.output ?? "no runner for this file type",
                    "exitCode": result?.exitCode ?? -1,
                    "cancelled": false,
                    "truncated": result?.truncated ?? false,
                ])
            }
        }
    }

    private static func ideNodePayload(_ n: IdeFileService.TreeNode) -> [String: Any] {
        var payload: [String: Any] = ["id": n.id, "name": n.name, "kind": n.kind]
        if let language = n.language { payload["language"] = language }
        if let children = n.children { payload["children"] = children.map(ideNodePayload) }
        return payload
    }

    private func emitAttachmentsSnapshot(_ attachments: [AttachmentService.Attachment]) {
        post([
            "type": "attachments.snapshot",
            "picking": false,
            "attachments": attachments.map { [
                "id": $0.id,
                "name": $0.name,
                "kind": $0.kind,
                "mimeType": $0.mimeType,
                "byteSize": $0.byteSize,
                "path": $0.path,
            ] },
        ])
    }

    private func emitAccountsSnapshot(_ accounts: [DetectedAccount]) {
        post([
            "type": "accounts.snapshot",
            "scanning": false,
            "scannedAt": Int(Date().timeIntervalSince1970 * 1000),
            "accounts": accounts.map { $0.eventPayload },
        ])
    }

    private func emitWorkspaceSnapshot() {
        let snapshot = workspaceStore.snapshot()
        let projects: [[String: Any]] = snapshot.projects.map { project in
            [
                "id": project.id,
                "path": project.path,
                "name": project.name,
                "available": project.available,
                "lastOpenedAt": project.lastOpenedAt,
            ]
        }
        let threads: [[String: Any]] = snapshot.threads.map { thread in
            var payload: [String: Any] = [
                "id": thread.id,
                "projectId": thread.projectId,
                "title": thread.title,
                "approvalPolicy": thread.approvalPolicy.rawValue,
                "status": thread.status.rawValue,
                "createdAt": thread.createdAt,
                "updatedAt": thread.updatedAt,
            ]
            if let recovery = thread.recovery {
                payload["recovery"] = [
                    "state": recovery.state.rawValue,
                    "reason": recovery.detail as Any,
                    "updatedAt": thread.updatedAt,
                ]
            }
            if let sessionId = thread.sessionId { payload["sessionId"] = sessionId }
            if let sessionPath = thread.sessionPath { payload["sessionPath"] = sessionPath }
            return payload
        }
        post([
            "type": "workspace.snapshot",
            "projects": projects,
            "threads": threads,
            "selectedProjectId": snapshot.selectedProjectId ?? NSNull(),
            "selectedThreadId": snapshot.selectedThreadId ?? NSNull(),
        ])
    }

    private func post(_ event: [String: Any]) {
        guard webView != nil else { return }
        webView.callAsyncJavaScript(
            "window.__JARVIS_HOST_RECEIVE__(event)",
            arguments: ["event": event],
            in: nil,
            in: .page,
            completionHandler: nil
        )
    }

    private func postHostError(
        commandId: String?,
        code: String,
        message: String,
        recoverable: Bool,
        projectPath: String? = nil,
        threadId: String? = nil
    ) {
        var event: [String: Any] = [
            "type": "host.error",
            "code": code,
            "message": message,
            "recoverable": recoverable,
        ]
        if let commandId { event["commandId"] = commandId }
        if let projectPath, let threadId {
            event["projectPath"] = projectPath
            event["threadId"] = threadId
        }
        post(event)
    }

    private func commandId(from body: Any) -> String? {
        (body as? [String: Any])?["id"] as? String
    }

    private func describe(_ error: HostCommandValidationError) -> String {
        switch error {
        case .malformed: return "The native command payload is malformed."
        case .unsupportedVersion(let version): return "Host contract version \(version) is not supported."
        case .unknownCommand(let command): return "Unknown host command: \(command)"
        case .missingField(let field): return "Missing required host command field: \(field)"
        case .invalidField(let field): return "Invalid host command field: \(field)"
        }
    }

    func shutdown() {
        runtime.stop()
    }

    private func isAllowedExternalURL(_ url: URL) -> Bool {
        guard let scheme = url.scheme?.lowercased() else { return false }
        return ["https", "http", "mailto"].contains(scheme)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        let openingMarker = "<script type=\"application/jarvis-renderer\">"
        let closingMarker = "</script>"
        guard let html = try? String(contentsOf: rendererURL, encoding: .utf8),
              let opening = html.range(of: openingMarker),
              let closing = html.range(of: closingMarker, options: .backwards),
              opening.upperBound <= closing.lowerBound else {
            showRendererLoadFailure(in: webView)
            return
        }

        let script = String(html[opening.upperBound..<closing.lowerBound])
        webView.evaluateJavaScript(script) { [weak self, weak webView] _, error in
            guard let self else { return }
            guard error == nil else {
                if let webView { self.showRendererLoadFailure(in: webView) }
                return
            }

            self.post(["type": "host.ready", "contractVersion": hostContractVersion, "platform": "macos"])
            self.emitWorkspaceSnapshot()
            if self.workspaceStore.snapshot().selectedProjectId != nil, self.selectedProjectURL == nil {
                self.postHostError(
                    commandId: nil,
                    code: "project-unavailable",
                    message: "The saved project folder is unavailable. Remove it or add the folder again to reauthorize access.",
                    recoverable: true
                )
            }
        }
    }

    private func showRendererLoadFailure(in webView: WKWebView) {
        let script = "document.getElementById('root').innerHTML = '<main style=\"padding:32px;color:#f3f3f3;background:#171717;font:16px -apple-system;min-height:100vh\"><h1>Jarvis Code could not load</h1><p>Quit and reopen the app. If this continues, reinstall the application.</p></main>'"
        webView.evaluateJavaScript(script)
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        if url.isFileURL, url.standardizedFileURL.path.hasPrefix(rendererRoot.path) {
            decisionHandler(.allow)
            return
        }
        if isAllowedExternalURL(url) {
            NSWorkspace.shared.open(url)
        } else {
            postHostError(commandId: nil, code: "external-url-denied", message: "Blocked navigation to an untrusted URL.", recoverable: true)
        }
        decisionHandler(.cancel)
    }
}
