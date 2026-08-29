import Foundation

enum RuntimeCompactionError: Error, LocalizedError {
    case unavailable
    case busy
    case invalidInstructions
    case rpcFailed

    var code: String {
        switch self {
        case .unavailable: return "runtime-compact-unavailable"
        case .busy: return "runtime-compact-busy"
        case .invalidInstructions: return "runtime-compact-invalid-instructions"
        case .rpcFailed: return "runtime-compact-rpc-failed"
        }
    }

    var errorDescription: String? {
        switch self {
        case .unavailable: return "Context compaction is unavailable until Jarvis is ready."
        case .busy: return "Another context compaction is already pending."
        case .invalidInstructions: return "Custom compaction instructions are invalid or too long."
        case .rpcFailed: return "Jarvis rejected the context compaction request."
        }
    }
}

enum RuntimeHtmlExportError: Error, LocalizedError {
    case unavailable
    case busy
    case invalidPath

    var code: String {
        switch self {
        case .unavailable: return "runtime-html-export-unavailable"
        case .busy: return "runtime-html-export-busy"
        case .invalidPath: return "runtime-html-export-invalid-path"
        }
    }

    var errorDescription: String? {
        switch self {
        case .unavailable: return "HTML export is unavailable until Jarvis is ready."
        case .busy: return "Another HTML export is already pending."
        case .invalidPath: return "The selected HTML export destination is invalid."
        }
    }
}

enum RuntimeForkMessagesError: Error, LocalizedError {
    case busy

    var code: String { "runtime-fork-messages-busy" }

    var errorDescription: String? { "Another fork-message lookup is already pending." }
}

enum RuntimeCommandsError: Error, LocalizedError {
    case busy

    var code: String { "runtime-commands-busy" }

    var errorDescription: String? { "Another runtime command lookup is already pending." }
}

enum RuntimeBashError: Error, LocalizedError {
    case unavailable
    case busy
    case invalidCommand

    var code: String {
        switch self {
        case .unavailable: return "runtime-bash-unavailable"
        case .busy: return "runtime-bash-busy"
        case .invalidCommand: return "runtime-bash-invalid-command"
        }
    }

    var errorDescription: String? {
        switch self {
        case .unavailable: return "Bash is unavailable until Jarvis is ready."
        case .busy: return "Another bash command is already running."
        case .invalidCommand: return "The bash command is empty or too long."
        }
    }
}

enum RuntimeSettingsSupervisorError: Error, LocalizedError {
    case unavailable
    case scope
    case busy
    case modelNotFound
    case unsupportedThinkingLevel

    var code: String {
        switch self {
        case .unavailable: return "runtime-settings-unavailable"
        case .scope: return "runtime-settings-scope"
        case .busy: return "runtime-settings-unavailable"
        case .modelNotFound: return "runtime-model-not-found"
        case .unsupportedThinkingLevel: return "runtime-thinking-level-unsupported"
        }
    }

    var errorDescription: String? {
        switch self {
        case .unavailable: return "Runtime settings are unavailable until Jarvis is ready."
        case .scope: return "Runtime settings commands must target the selected project and thread."
        case .busy: return "Another runtime settings change is already pending."
        case .modelNotFound: return "The selected model is not available in this Jarvis session."
        case .unsupportedThinkingLevel: return "The selected effort is not supported by the current model."
        }
    }
}

final class RuntimeSupervisor {
    typealias EventHandler = (_ project: URL, _ threadId: String, _ event: [String: Any]) -> Void
    typealias StatusHandler = (_ project: URL, _ threadId: String, _ status: String, _ detail: String?) -> Void
    typealias StderrHandler = (_ project: URL, _ threadId: String, _ line: String) -> Void
    typealias ExitHandler = (_ project: URL, _ threadId: String, _ status: Int32?, _ expected: Bool) -> Void
    typealias SessionStateHandler = (_ project: URL, _ threadId: String, _ sessionId: String?, _ sessionPath: String?, _ sessionName: String?) -> Void
    typealias LifecycleHandler = (_ project: URL, _ threadId: String, _ checkpointPhase: String?, _ recoveryState: String?, _ recoveryReason: String?) -> Void
    typealias ErrorHandler = (_ code: String, _ message: String) -> Void
    typealias SettingsHandler = (_ project: URL, _ threadId: String, _ settings: RuntimeSettingsSnapshot) -> Void
    typealias SettingsErrorHandler = (
        _ project: URL,
        _ threadId: String,
        _ commandId: String?,
        _ code: String,
        _ message: String
    ) -> Void
    typealias RetryHandler = (_ project: URL, _ threadId: String, _ snapshot: RuntimeRetrySnapshot) -> Void
    typealias CompactionHandler = (_ project: URL, _ threadId: String, _ commandId: String, _ success: Bool) -> Void
    typealias BashHandler = (_ project: URL, _ threadId: String, _ commandId: String, _ result: RuntimeBashResult?, _ success: Bool) -> Void
    typealias StatsHandler = (_ project: URL, _ threadId: String, _ stats: RuntimeStatsSnapshot) -> Void
    typealias LastAssistantTextHandler = (_ project: URL, _ threadId: String, _ text: RuntimeLastAssistantTextSnapshot) -> Void
    typealias ForkMessagesHandler = (_ project: URL, _ threadId: String, _ messages: [[String: Any]]) -> Void
    typealias CommandsHandler = (_ project: URL, _ threadId: String, _ commands: [[String: Any]]) -> Void
    typealias NewSessionHandler = (_ project: URL, _ threadId: String, _ commandId: String, _ cancelled: Bool, _ success: Bool) -> Void
    typealias CloneSessionHandler = (_ project: URL, _ threadId: String, _ commandId: String, _ cancelled: Bool, _ success: Bool) -> Void
    typealias ForkSessionHandler = (_ project: URL, _ threadId: String, _ commandId: String, _ cancelled: Bool, _ success: Bool) -> Void
    typealias HtmlExportHandler = (_ project: URL, _ threadId: String, _ commandId: String, _ path: String?, _ success: Bool) -> Void
    typealias Launcher = (executable: URL, arguments: [String])

    var onEvent: EventHandler?
    var onStatus: StatusHandler?
    var onStderr: StderrHandler?
    var onExit: ExitHandler?
    var onSessionState: SessionStateHandler?
    var onLifecycle: LifecycleHandler?
    var onError: ErrorHandler?
    var onSettings: SettingsHandler?
    var onSettingsError: SettingsErrorHandler?
    var onRetry: RetryHandler?
    var onCompaction: CompactionHandler?
    var onBash: BashHandler?
    var onStats: StatsHandler?
    var onLastAssistantText: LastAssistantTextHandler?
    var onForkMessages: ForkMessagesHandler?
    var onCommands: CommandsHandler?
    var onNewSession: NewSessionHandler?
    var onCloneSession: CloneSessionHandler?
    var onForkSession: ForkSessionHandler?
    var onHtmlExport: HtmlExportHandler?

    private let bootstrapSwitchId = "__jarvis_native_switch_session"
    private let bootstrapStateId = "__jarvis_native_get_state"
    private let bootstrapMessagesId = "__jarvis_native_get_messages"
    private let bootstrapModelsId = "__jarvis_native_get_available_models"
    private var bootstrapPending = Set<String>()
    private var latestState: [String: Any]?
    private var latestModels: [[String: Any]]?
    private var latestSettings: RuntimeSettingsSnapshot?
    private var runtimeStatus = "stopped"
    private var autoRetryEnabled: Bool?
    private var retryMaxAttempts = 0
    private var pendingMutation: (commandId: String, responseId: String, refreshId: String)?
    private var pendingCompaction: (commandId: String, responseId: String)?
    private var pendingBash: (commandId: String, responseId: String)?
    private var pendingStats: (commandId: String, responseId: String)?
    private var pendingLastAssistantText: (commandId: String, responseId: String)?
    private var pendingForkMessages: (commandId: String, responseId: String)?
    private var pendingCommands: (commandId: String, responseId: String)?
    private var pendingNewSession: (commandId: String, responseId: String)?
    private var pendingCloneSession: (commandId: String, responseId: String)?
    private var pendingForkSession: (commandId: String, responseId: String)?
    private var pendingHtmlExport: (commandId: String, responseId: String)?
    private var pendingRefresh: (
        commandId: String,
        stateId: String,
        modelsId: String,
        state: [String: Any]?,
        models: [[String: Any]]?
    )?
    private var passiveRefreshId: String?
    private var bootstrapFailed = false
    private var approvalPolicy: ApprovalPolicy = .manual
    private var hasActiveCheckpoint = false
    private var automaticallyResolvedRequestIds = Set<String>()
    private var process: Process?
    private var processGeneration = UUID()
    private var input: FileHandle?
    private var output: FileHandle?
    private var errorOutput: FileHandle?
    private var projectURL: URL?
    private var threadId: String?
    private var securityScopeActive = false
    private let stdoutDecoder = RuntimeLineDecoder()
    private let stderrDecoder = RuntimeLineDecoder()
    private let launcherResolver: () -> Launcher
    private let stopGracePeriod: TimeInterval
    private let automaticResponseWriter: (([String: Any]) throws -> Void)?
    private let promptWriter: (([String: Any]) throws -> Void)?
    private var logEntries: [RuntimeLogEntry] = []
    private var logSequence = 0
    private var logProjectURL: URL?
    private var logThreadId: String?
    private let logStateLock = NSLock()

    init() {
        launcherResolver = Self.resolveLauncher
        stopGracePeriod = 1.5
        automaticResponseWriter = nil
        promptWriter = nil
    }

    init(
        launcherResolver: @escaping () -> Launcher,
        stopGracePeriod: TimeInterval,
        automaticResponseWriter: (([String: Any]) throws -> Void)? = nil,
        promptWriter: (([String: Any]) throws -> Void)? = nil
    ) {
        self.launcherResolver = launcherResolver
        self.stopGracePeriod = max(0, stopGracePeriod)
        self.automaticResponseWriter = automaticResponseWriter
        self.promptWriter = promptWriter
    }

    var isRunning: Bool { process?.isRunning == true }

    func start(
        projectURL requestedProjectURL: URL,
        threadId: String,
        sessionPath: String?,
        approvalPolicy: ApprovalPolicy = .manual
    ) throws {
        let projectURL = requestedProjectURL.standardizedFileURL
        var isDirectory: ObjCBool = false
        guard FileManager.default.fileExists(atPath: projectURL.path, isDirectory: &isDirectory), isDirectory.boolValue else {
            throw RuntimeSupervisorError.invalidProject(projectURL.path)
        }

        stop()
        _ = stdoutDecoder.flush()
        _ = stderrDecoder.flush()
        let processGeneration = UUID()
        self.processGeneration = processGeneration
        self.projectURL = projectURL
        self.threadId = threadId
        self.approvalPolicy = approvalPolicy
        automaticallyResolvedRequestIds.removeAll()
        bootstrapPending.removeAll()
        bootstrapFailed = false
        latestState = nil
        latestModels = nil
        latestSettings = nil
        autoRetryEnabled = nil
        retryMaxAttempts = 0
        hasActiveCheckpoint = false
        pendingMutation = nil
        pendingCompaction = nil
        pendingBash = nil
        pendingStats = nil
        pendingLastAssistantText = nil
        pendingForkMessages = nil
        pendingCommands = nil
        pendingHtmlExport = nil
        pendingRefresh = nil
        runtimeStatus = "starting"
        logStateLock.lock()
        logEntries.removeAll()
        logSequence = 0
        logProjectURL = projectURL
        logThreadId = threadId
        logStateLock.unlock()
        appendRuntimeLog(
            category: "runtime",
            event: "starting",
            detail: sessionPath == nil ? "Creating Jarvis session" : "Restoring Jarvis session",
            payload: ["restoringSession": sessionPath != nil, "approvalPolicy": approvalPolicy.rawValue],
            project: projectURL,
            threadId: threadId
        )
        securityScopeActive = projectURL.startAccessingSecurityScopedResource()
        onStatus?(projectURL, threadId, runtimeStatus, sessionPath == nil ? "Creating Jarvis session" : "Restoring Jarvis session")

        let process = Process()
        let inputPipe = Pipe()
        let outputPipe = Pipe()
        let errorPipe = Pipe()
        let launch = launcherResolver()

        process.executableURL = launch.executable
        process.arguments = launch.arguments
        process.currentDirectoryURL = projectURL
        process.standardInput = inputPipe
        process.standardOutput = outputPipe
        process.standardError = errorPipe
        var environment = ProcessInfo.processInfo.environment
        environment["TERM"] = "dumb"
        environment["NO_COLOR"] = "1"
        environment["JARVIS_NATIVE_HOST"] = "1"
        environment["PATH"] = Self.augmentedPath(environment["PATH"])
        process.environment = environment

        outputPipe.fileHandleForReading.readabilityHandler = { [weak self] handle in
            guard let self, self.processGeneration == processGeneration else { return }
            let data = handle.availableData
            guard !data.isEmpty else { return }
            for line in self.stdoutDecoder.append(data) {
                self.consumeRuntimeLine(line, project: projectURL, threadId: threadId, generation: processGeneration)
            }
        }
        errorPipe.fileHandleForReading.readabilityHandler = { [weak self] handle in
            guard let self, self.processGeneration == processGeneration else { return }
            let data = handle.availableData
            guard !data.isEmpty else { return }
            for line in self.stderrDecoder.append(data) {
                self.consumeStderrLine(line, project: projectURL, threadId: threadId, generation: processGeneration)
            }
        }
        process.terminationHandler = { [weak self] terminated in
            DispatchQueue.main.async {
                self?.handleTermination(
                    terminated,
                    project: projectURL,
                    threadId: threadId,
                    generation: processGeneration
                )
            }
        }

        self.process = process
        input = inputPipe.fileHandleForWriting
        output = outputPipe.fileHandleForReading
        errorOutput = errorPipe.fileHandleForReading

        do {
            try process.run()
            try bootstrapSession(sessionPath: sessionPath)
        } catch {
            stop()
            throw error
        }
    }

    func sendPrompt(_ text: String, delivery: PromptDelivery? = nil) throws {
        guard isRunning, let projectURL, let threadId else { throw RuntimeSupervisorError.notRunning }
        guard runtimeStatus == "ready" || runtimeStatus == "busy" else {
            throw RuntimeSupervisorError.notReady
        }
        let isBusy = runtimeStatus == "busy"
        var payload: [String: Any] = ["type": "prompt", "message": text]
        if isBusy {
            payload["streamingBehavior"] = (delivery ?? .followUp).rawValue
        }
        if let promptWriter {
            try promptWriter(payload)
        } else {
            try write(payload)
        }
        if !isBusy {
            runtimeStatus = "busy"
            hasActiveCheckpoint = true
            onStatus?(projectURL, threadId, runtimeStatus, nil)
            onLifecycle?(projectURL, threadId, "active", nil, nil)
        }
    }

    func executeBash(_ command: String, commandId: String) throws {
        try requireRuntimeReady()
        guard pendingBash == nil else { throw RuntimeBashError.busy }
        guard !command.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, command.count <= 8_000 else {
            throw RuntimeBashError.invalidCommand
        }
        let responseId = "__jarvis_native_bash_\(UUID().uuidString)"
        pendingBash = (commandId, responseId)
        do {
            try write(["id": responseId, "type": "bash", "command": command])
        } catch {
            pendingBash = nil
            throw error
        }
        runtimeStatus = "busy"
        hasActiveCheckpoint = true
        if let projectURL, let threadId {
            onStatus?(projectURL, threadId, runtimeStatus, "Running bash command")
        }
    }

    func abortBash() throws {
        guard isRunning, pendingBash != nil else { throw RuntimeBashError.unavailable }
        try write(["id": "__jarvis_native_abort_bash_\(UUID().uuidString)", "type": "abort_bash"])
    }

    func compact(customInstructions: String? = nil, commandId: String) throws {
        try requireRuntimeReady()
        guard pendingCompaction == nil else { throw RuntimeCompactionError.busy }
        if let customInstructions,
           customInstructions.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || customInstructions.count > 2_000 {
            throw RuntimeCompactionError.invalidInstructions
        }
        let responseId = "__jarvis_native_compact_\(UUID().uuidString)"
        pendingCompaction = (commandId, responseId)
        var payload: [String: Any] = ["id": responseId, "type": "compact"]
        if let customInstructions { payload["customInstructions"] = customInstructions }
        do {
            try write(payload)
        } catch {
            pendingCompaction = nil
            throw error
        }
        runtimeStatus = "busy"
        hasActiveCheckpoint = true
        if let projectURL, let threadId {
            onStatus?(projectURL, threadId, runtimeStatus, "Compacting context")
        }
    }

    func matches(projectURL: URL, threadId: String) -> Bool {
        isRunning && self.projectURL == projectURL.standardizedFileURL && self.threadId == threadId
    }

    func exportRuntimeLogData(projectURL: URL, threadId: String) throws -> Data {
        let project = projectURL.standardizedFileURL
        logStateLock.lock()
        defer { logStateLock.unlock() }
        guard logProjectURL == project, logThreadId == threadId else {
            throw RuntimeLogExportError.scope
        }
        guard logProjectURL != nil, logThreadId != nil else {
            throw RuntimeLogExportError.unavailable
        }
        return try RuntimeLogArchive(
            exportedAt: Int64(Date().timeIntervalSince1970 * 1000),
            projectPath: project.path,
            threadId: threadId,
            entries: logEntries
        ).jsonData()
    }

    func newSession(commandId: String) throws {
        try requireRuntimeReady()
        guard pendingNewSession == nil, pendingCloneSession == nil, pendingForkSession == nil else { throw RuntimeSettingsSupervisorError.busy }
        let responseId = "__jarvis_native_new_session_\(UUID().uuidString)"
        pendingNewSession = (commandId, responseId)
        do {
            try write(["id": responseId, "type": "new_session"])
        } catch {
            pendingNewSession = nil
            throw error
        }
    }

    func cloneSession(commandId: String) throws {
        try requireRuntimeReady()
        guard pendingCloneSession == nil, pendingNewSession == nil, pendingForkSession == nil else { throw RuntimeSettingsSupervisorError.busy }
        let responseId = "__jarvis_native_clone_session_\(UUID().uuidString)"
        pendingCloneSession = (commandId, responseId)
        do {
            try write(["id": responseId, "type": "clone"])
        } catch {
            pendingCloneSession = nil
            throw error
        }
    }

    func forkSession(entryId: String, commandId: String) throws {
        try requireRuntimeReady()
        guard pendingForkSession == nil, pendingNewSession == nil, pendingCloneSession == nil else { throw RuntimeSettingsSupervisorError.busy }
        let responseId = "__jarvis_native_fork_session_\(UUID().uuidString)"
        pendingForkSession = (commandId, responseId)
        do {
            try write(["id": responseId, "type": "fork", "entryId": entryId])
        } catch {
            pendingForkSession = nil
            throw error
        }
    }

    func refreshStats(commandId: String) throws {
        try requireRuntimeReady()
        guard pendingStats == nil else { throw RuntimeSettingsSupervisorError.busy }
        let responseId = "__jarvis_native_stats_\(UUID().uuidString)"
        pendingStats = (commandId, responseId)
        do {
            try write(["id": responseId, "type": "get_session_stats"])
        } catch {
            pendingStats = nil
            throw error
        }
    }

    func refreshLastAssistantText(commandId: String) throws {
        try requireRuntimeReady()
        guard pendingLastAssistantText == nil else { throw RuntimeSettingsSupervisorError.busy }
        let responseId = "__jarvis_native_last_assistant_text_\(UUID().uuidString)"
        pendingLastAssistantText = (commandId, responseId)
        do {
            try write(["id": responseId, "type": "get_last_assistant_text"])
        } catch {
            pendingLastAssistantText = nil
            throw error
        }
    }

    func refreshForkMessages(commandId: String) throws {
        try requireRuntimeReady()
        guard pendingForkMessages == nil else { throw RuntimeForkMessagesError.busy }
        let responseId = "__jarvis_native_fork_messages_\(UUID().uuidString)"
        pendingForkMessages = (commandId, responseId)
        do {
            try write(["id": responseId, "type": "get_fork_messages"])
        } catch {
            pendingForkMessages = nil
            throw error
        }
    }

    func refreshCommands(commandId: String) throws {
        try requireRuntimeReady()
        guard pendingCommands == nil else { throw RuntimeCommandsError.busy }
        let responseId = "__jarvis_native_commands_\(UUID().uuidString)"
        pendingCommands = (commandId, responseId)
        do {
            try write(["id": responseId, "type": "get_commands"])
        } catch {
            pendingCommands = nil
            throw error
        }
    }

    func exportHtml(outputPath: String, commandId: String) throws {
        try requireRuntimeReady()
        guard pendingHtmlExport == nil else { throw RuntimeHtmlExportError.busy }
        guard !outputPath.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, outputPath.count <= 4_096 else {
            throw RuntimeHtmlExportError.invalidPath
        }
        let responseId = "__jarvis_native_export_html_\(UUID().uuidString)"
        pendingHtmlExport = (commandId, responseId)
        do {
            try write(["id": responseId, "type": "export_html", "outputPath": outputPath])
        } catch {
            pendingHtmlExport = nil
            throw error
        }
    }

    func refreshSettings(commandId: String) throws {
        try requireRuntimeReady()
        guard pendingRefresh == nil, pendingMutation == nil else { throw RuntimeSettingsSupervisorError.busy }
        let token = UUID().uuidString
        let stateId = "__jarvis_native_settings_state_\(token)"
        let modelsId = "__jarvis_native_settings_models_\(token)"
        pendingRefresh = (commandId, stateId, modelsId, nil, nil)
        do {
            try write(["id": stateId, "type": "get_state"])
            try write(["id": modelsId, "type": "get_available_models"])
        } catch {
            pendingRefresh = nil
            throw error
        }
    }

    func setModel(provider: String, modelId: String, commandId: String) throws {
        try requireSettingsReady()
        guard pendingRefresh == nil, pendingMutation == nil else { throw RuntimeSettingsSupervisorError.busy }
        guard latestSettings?.availableModels.contains(where: { $0.provider == provider && $0.id == modelId }) == true else {
            throw RuntimeSettingsSupervisorError.modelNotFound
        }
        let token = UUID().uuidString
        let responseId = "__jarvis_native_set_model_\(token)"
        let refreshId = "__jarvis_native_set_model_state_\(token)"
        pendingMutation = (commandId, responseId, refreshId)
        do {
            try write(["id": responseId, "type": "set_model", "provider": provider, "modelId": modelId])
        } catch {
            pendingMutation = nil
            throw error
        }
    }

    func cycleModel(commandId: String) throws {
        try requireSettingsReady()
        guard pendingRefresh == nil, pendingMutation == nil else { throw RuntimeSettingsSupervisorError.busy }
        let token = UUID().uuidString
        let responseId = "__jarvis_native_cycle_model_\(token)"
        let refreshId = "__jarvis_native_cycle_model_state_\(token)"
        pendingMutation = (commandId, responseId, refreshId)
        do {
            try write(["id": responseId, "type": "cycle_model"])
        } catch {
            pendingMutation = nil
            throw error
        }
    }

    func cycleThinkingLevel(commandId: String) throws {
        try requireSettingsReady()
        guard pendingRefresh == nil, pendingMutation == nil else { throw RuntimeSettingsSupervisorError.busy }
        guard let settings = latestSettings,
              let current = settings.currentModel,
              let model = settings.availableModels.first(where: { $0.provider == current.provider && $0.id == current.id }),
              !model.supportedThinkingLevels.isEmpty
        else { throw RuntimeSettingsSupervisorError.unsupportedThinkingLevel }
        let token = UUID().uuidString
        let responseId = "__jarvis_native_cycle_thinking_\(token)"
        let refreshId = "__jarvis_native_cycle_thinking_state_\(token)"
        pendingMutation = (commandId, responseId, refreshId)
        do {
            try write(["id": responseId, "type": "cycle_thinking_level"])
        } catch {
            pendingMutation = nil
            throw error
        }
    }

    func setThinkingLevel(_ level: ThinkingLevel, commandId: String) throws {
        try requireSettingsReady()
        guard pendingRefresh == nil, pendingMutation == nil else { throw RuntimeSettingsSupervisorError.busy }
        guard let settings = latestSettings,
              let current = settings.currentModel,
              let model = settings.availableModels.first(where: { $0.provider == current.provider && $0.id == current.id }),
              model.supportedThinkingLevels.contains(level)
        else { throw RuntimeSettingsSupervisorError.unsupportedThinkingLevel }
        let token = UUID().uuidString
        let responseId = "__jarvis_native_set_thinking_\(token)"
        let refreshId = "__jarvis_native_set_thinking_state_\(token)"
        pendingMutation = (commandId, responseId, refreshId)
        do {
            try write(["id": responseId, "type": "set_thinking_level", "level": level.rawValue])
        } catch {
            pendingMutation = nil
            throw error
        }
    }

    func setSteeringMode(_ mode: QueueMode, commandId: String) throws {
        try requireSettingsReady()
        guard pendingRefresh == nil, pendingMutation == nil else { throw RuntimeSettingsSupervisorError.busy }
        let token = UUID().uuidString
        let responseId = "__jarvis_native_set_steering_mode_\(token)"
        let refreshId = "__jarvis_native_set_steering_mode_state_\(token)"
        pendingMutation = (commandId, responseId, refreshId)
        do {
            try write(["id": responseId, "type": "set_steering_mode", "mode": mode.rawValue])
        } catch {
            pendingMutation = nil
            throw error
        }
    }

    func setFollowUpMode(_ mode: QueueMode, commandId: String) throws {
        try requireSettingsReady()
        guard pendingRefresh == nil, pendingMutation == nil else { throw RuntimeSettingsSupervisorError.busy }
        let token = UUID().uuidString
        let responseId = "__jarvis_native_set_follow_up_mode_\(token)"
        let refreshId = "__jarvis_native_set_follow_up_mode_state_\(token)"
        pendingMutation = (commandId, responseId, refreshId)
        do {
            try write(["id": responseId, "type": "set_follow_up_mode", "mode": mode.rawValue])
        } catch {
            pendingMutation = nil
            throw error
        }
    }

    func setAutoCompaction(enabled: Bool, commandId: String) throws {
        try requireSettingsReady()
        guard pendingRefresh == nil, pendingMutation == nil else { throw RuntimeSettingsSupervisorError.busy }
        let token = UUID().uuidString
        let responseId = "__jarvis_native_set_auto_compaction_\(token)"
        let refreshId = "__jarvis_native_set_auto_compaction_state_\(token)"
        pendingMutation = (commandId, responseId, refreshId)
        do {
            try write(["id": responseId, "type": "set_auto_compaction", "enabled": enabled])
        } catch {
            pendingMutation = nil
            throw error
        }
    }

    func setApprovalPolicy(_ policy: ApprovalPolicy) {
        approvalPolicy = policy
    }

    func setSessionName(_ name: String) throws {
        guard isRunning else { throw RuntimeSupervisorError.notRunning }
        try write(["type": "set_session_name", "name": name])
    }

    func abort() throws {
        guard isRunning else { throw RuntimeSupervisorError.notRunning }
        try write(["type": "abort"])
    }

    func setAutoRetry(enabled: Bool) throws {
        guard isRunning else { throw RuntimeSupervisorError.notRunning }
        autoRetryEnabled = enabled
        try write(["type": "set_auto_retry", "enabled": enabled])
    }

    func abortRetry() throws {
        guard isRunning else { throw RuntimeSupervisorError.notRunning }
        try write(["type": "abort_retry"])
    }

    func respondToExtension(requestId: String, response: HostExtensionResponse) throws {
        guard isRunning else { throw RuntimeSupervisorError.notRunning }
        var payload: [String: Any] = ["type": "extension_ui_response", "id": requestId]
        switch response.kind {
        case .confirm:
            payload["confirmed"] = response.confirmed ?? false
        case .select, .input:
            if let value = response.value {
                payload["value"] = value
            } else {
                payload["cancelled"] = true
            }
        }
        try write(payload)
    }

    func stop() {
        guard let process else {
            closeSecurityScope()
            return
        }
        let stoppedProject = projectURL
        let stoppedThreadId = threadId
        if let stoppedProject, let stoppedThreadId {
            runtimeStatus = "stopping"
            onStatus?(stoppedProject, stoppedThreadId, runtimeStatus, nil)
        }
        output?.readabilityHandler = nil
        errorOutput?.readabilityHandler = nil

        if process.isRunning {
            try? input?.close()
            input = nil
            waitForExit(process, timeout: stopGracePeriod / 2)
        }
        if process.isRunning {
            process.terminate()
            waitForExit(process, timeout: stopGracePeriod / 2)
        }
        if process.isRunning {
            kill(process.processIdentifier, SIGKILL)
            process.waitUntilExit()
        }

        if let stoppedProject, let stoppedThreadId {
            appendRuntimeLog(
                category: "runtime",
                event: "exit",
                detail: "Jarvis runtime stopped",
                payload: ["expected": true],
                project: stoppedProject,
                threadId: stoppedThreadId
            )
        }

        resetProcessHandles()
        closeSecurityScope()
        if let stoppedProject, let stoppedThreadId {
            runtimeStatus = "stopped"
            if hasActiveCheckpoint {
                onLifecycle?(stoppedProject, stoppedThreadId, "active", "interrupted", "app-terminated")
            } else {
                onLifecycle?(stoppedProject, stoppedThreadId, nil, nil, nil)
            }
            onStatus?(stoppedProject, stoppedThreadId, runtimeStatus, nil)
            onExit?(stoppedProject, stoppedThreadId, nil, true)
        }
    }

    private func bootstrapSession(sessionPath: String?) throws {
        if let sessionPath {
            bootstrapPending.insert(bootstrapSwitchId)
            try write(["id": bootstrapSwitchId, "type": "switch_session", "sessionPath": sessionPath])
        } else {
            try requestBootstrapStateAndMessages()
        }
    }

    private func requestBootstrapStateAndMessages() throws {
        bootstrapPending.insert(bootstrapStateId)
        bootstrapPending.insert(bootstrapMessagesId)
        try write(["id": bootstrapStateId, "type": "get_state"])
        try write(["id": bootstrapMessagesId, "type": "get_messages"])
        try write(["id": bootstrapModelsId, "type": "get_available_models"])
    }

    private func waitForExit(_ process: Process, timeout: TimeInterval) {
        let deadline = Date().addingTimeInterval(timeout)
        while process.isRunning, Date() < deadline {
            Thread.sleep(forTimeInterval: 0.01)
        }
    }

    private func write(_ object: [String: Any]) throws {
        guard let input else { throw RuntimeSupervisorError.notRunning }
        let typeName = object["type"] as? String ?? "unknown"
        appendRuntimeLog(
            category: "protocol",
            event: "outbound.\(typeName)",
            payload: sanitizeRuntimeLogDictionary(object),
            project: projectURL,
            threadId: threadId
        )
        var data = try JSONSerialization.data(withJSONObject: object)
        data.append(0x0A)
        try input.write(contentsOf: data)
    }

    private func consumeRuntimeLine(_ line: Data, project: URL, threadId: String, generation: UUID) {
        guard let object = try? JSONSerialization.jsonObject(with: line) as? [String: Any],
              object["type"] is String
        else {
            appendRuntimeLog(
                category: "protocol",
                event: "inbound.invalid",
                detail: redactRuntimeLogText(String(data: line, encoding: .utf8) ?? "<binary>"),
                project: project,
                threadId: threadId
            )
            DispatchQueue.main.async { [weak self] in
                guard let self, self.processGeneration == generation,
                      self.projectURL == project, self.threadId == threadId else { return }
                self.onError?("runtime-protocol", "Jarvis emitted invalid RPC output.")
            }
            return
        }

        let typeName = object["type"] as? String ?? "unknown"
        appendRuntimeLog(
            category: typeName == "extension_ui_request" ? "approval" : "protocol",
            event: "inbound.\(typeName)",
            payload: sanitizeRuntimeLogDictionary(object),
            project: project,
            threadId: threadId
        )

        DispatchQueue.main.async { [weak self] in
            guard let self, self.processGeneration == generation,
                  self.projectURL == project, self.threadId == threadId else { return }
            self.consumeBootstrapResponse(object, project: project, threadId: threadId)
            self.consumeSettingsResponse(object, project: project, threadId: threadId)
            self.consumeStatsResponse(object, project: project, threadId: threadId)
            self.consumeLastAssistantTextResponse(object, project: project, threadId: threadId)
            self.consumeForkMessagesResponse(object, project: project, threadId: threadId)
            self.consumeCommandsResponse(object, project: project, threadId: threadId)
            self.consumeNewSessionResponse(object, project: project, threadId: threadId)
            self.consumeCloneSessionResponse(object, project: project, threadId: threadId)
            self.consumeForkSessionResponse(object, project: project, threadId: threadId)
            self.consumeHtmlExportResponse(object, project: project, threadId: threadId)
            self.consumeCompactionResponse(object, project: project, threadId: threadId)
            self.consumeBashResponse(object, project: project, threadId: threadId)
            if object["type"] as? String == "extension_ui_request" {
                if let event = self.handleApprovalPolicy(object) {
                    self.onEvent?(project, threadId, event)
                }
                return
            }
            if let type = object["type"] as? String {
                self.consumeRetryEvent(object, project: project, threadId: threadId)
                if type == "agent_start" {
                    self.runtimeStatus = "busy"
                    self.onStatus?(project, threadId, self.runtimeStatus, nil)
                }
                if type == "agent_end" {
                    self.runtimeStatus = "ready"
                    self.hasActiveCheckpoint = false
                    self.onLifecycle?(project, threadId, nil, nil, nil)
                    self.onStatus?(project, threadId, self.runtimeStatus, nil)
                    let refreshId = "__jarvis_native_refresh_state_\(UUID().uuidString)"
                    self.passiveRefreshId = refreshId
                    try? self.write(["id": refreshId, "type": "get_state"])
                }
            }
            self.onEvent?(project, threadId, object)
        }
    }

    private func consumeRetryEvent(_ object: [String: Any], project: URL, threadId: String) {
        guard let type = object["type"] as? String else { return }
        let snapshot: RuntimeRetrySnapshot
        switch type {
        case "auto_retry_start":
            guard let attempt = object["attempt"] as? Int,
                  let maxAttempts = object["maxAttempts"] as? Int,
                  let delayMs = object["delayMs"] as? Int,
                  let errorMessage = object["errorMessage"] as? String,
                  attempt >= 1, maxAttempts >= attempt, delayMs >= 0 else { return }
            retryMaxAttempts = maxAttempts
            snapshot = RuntimeRetrySnapshot(
                autoEnabled: autoRetryEnabled,
                phase: "waiting",
                attempt: attempt,
                maxAttempts: maxAttempts,
                delayMs: delayMs,
                errorMessage: errorMessage,
                finalError: nil
            )
        case "auto_retry_end":
            guard let success = object["success"] as? Bool,
                  let attempt = object["attempt"] as? Int,
                  attempt >= 0 else { return }
            snapshot = RuntimeRetrySnapshot(
                autoEnabled: autoRetryEnabled,
                phase: success ? "idle" : "failed",
                attempt: attempt,
                maxAttempts: retryMaxAttempts,
                delayMs: 0,
                errorMessage: nil,
                finalError: success ? nil : object["finalError"] as? String
            )
        default:
            return
        }
        onRetry?(project, threadId, snapshot)
    }

    private func handleApprovalPolicy(_ request: [String: Any]) -> [String: Any]? {
        guard approvalPolicy != .manual,
              let requestId = request["id"] as? String,
              !requestId.isEmpty,
              let method = request["method"] as? String
        else { return request }

        if automaticallyResolvedRequestIds.contains(requestId) { return nil }

        let decision: String
        var response: [String: Any] = ["type": "extension_ui_response", "id": requestId]
        switch (approvalPolicy, method) {
        case (.auto, "confirm"):
            response["confirmed"] = true
            decision = "approved"
        case (.auto, _):
            return request
        case (.skip, "confirm"):
            response["confirmed"] = false
            decision = "declined"
        case (.skip, "select"), (.skip, "input"), (.skip, "editor"):
            response["cancelled"] = true
            decision = "cancelled"
        case (.skip, _), (.manual, _):
            return request
        }

        do {
            if let automaticResponseWriter {
                try automaticResponseWriter(response)
            } else {
                try write(response)
            }
        } catch {
            onError?("approval-auto-response-failed", "Jarvis could not apply the \(approvalPolicy.rawValue) approval policy: \(error.localizedDescription)")
            return request
        }

        appendRuntimeLog(
            category: "approval",
            event: "auto-response",
            payload: ["id": requestId, "method": method, "policy": approvalPolicy.rawValue, "decision": decision],
            project: projectURL,
            threadId: threadId
        )

        automaticallyResolvedRequestIds.insert(requestId)
        var resolvedRequest = request
        resolvedRequest["nativeResolution"] = [
            "policy": approvalPolicy.rawValue,
            "decision": decision,
        ]
        return resolvedRequest
    }

    private func consumeBootstrapResponse(_ object: [String: Any], project: URL, threadId: String) {
        guard object["type"] as? String == "response", let id = object["id"] as? String else { return }
        let isBootstrapResponse = bootstrapPending.contains(id)
        let isPassiveRefresh = id == passiveRefreshId
        if id == bootstrapStateId || isPassiveRefresh {
            captureSessionState(object, project: project, threadId: threadId)
            if object["success"] as? Bool != false { latestState = object["data"] as? [String: Any] }
        }
        if id == bootstrapModelsId {
            guard object["success"] as? Bool != false,
                  let data = object["data"] as? [String: Any],
                  let models = data["models"] as? [[String: Any]]
            else {
                latestModels = nil
                latestSettings = nil
                onSettingsError?(project, threadId, nil, "runtime-settings-rpc-failed",
                                 "Jarvis could not load the model catalog.")
                return
            }
            latestModels = models
            if bootstrapPending.isEmpty, !emitSettings(project: project, threadId: threadId) {
                onSettingsError?(project, threadId, nil, "runtime-settings-unavailable",
                                 "Jarvis returned invalid runtime settings.")
            }
        }
        guard isBootstrapResponse else {
            if isPassiveRefresh {
                passiveRefreshId = nil
                if pendingMutation == nil, pendingRefresh == nil {
                    emitSettings(project: project, threadId: threadId)
                }
            }
            return
        }

        bootstrapPending.remove(id)
        if object["success"] as? Bool == false {
            failBootstrap(
                "Jarvis could not restore the saved session.",
                project: project,
                threadId: threadId
            )
            return
        }
        if id == bootstrapSwitchId {
            do {
                try requestBootstrapStateAndMessages()
            } catch {
                failBootstrap("Jarvis could not continue session restoration.", project: project, threadId: threadId)
                return
            }
        }
        if bootstrapPending.isEmpty, !bootstrapFailed {
            guard latestState != nil else {
                failBootstrap("Jarvis returned malformed session state.", project: project, threadId: threadId)
                return
            }
            runtimeStatus = "ready"
            onLifecycle?(project, threadId, nil, nil, nil)
            onStatus?(project, threadId, runtimeStatus, nil)
            if latestModels != nil, !emitSettings(project: project, threadId: threadId) {
                onSettingsError?(project, threadId, nil, "runtime-settings-unavailable",
                                 "Jarvis returned invalid runtime settings.")
            }
        }
    }

    private func consumeBashResponse(_ object: [String: Any], project: URL, threadId: String) {
        guard object["type"] as? String == "response",
              let id = object["id"] as? String,
              let bash = pendingBash,
              id == bash.responseId
        else { return }
        pendingBash = nil
        let success = object["success"] as? Bool == true
        runtimeStatus = "ready"
        hasActiveCheckpoint = false
        if success,
           let data = object["data"] as? [String: Any],
           let output = data["output"] as? String,
           let cancelled = data["cancelled"] as? Bool,
           let truncated = data["truncated"] as? Bool {
            onStatus?(project, threadId, runtimeStatus, nil)
            onLifecycle?(project, threadId, nil, nil, nil)
            onBash?(project, threadId, bash.commandId, RuntimeBashResult(
                output: output,
                exitCode: data["exitCode"] as? Int,
                cancelled: cancelled,
                truncated: truncated
            ), true)
        } else {
            onStatus?(project, threadId, runtimeStatus, "Bash command failed")
            onBash?(project, threadId, bash.commandId, nil, false)
        }
    }

    private func consumeCompactionResponse(_ object: [String: Any], project: URL, threadId: String) {
        guard object["type"] as? String == "response",
              let id = object["id"] as? String,
              let compaction = pendingCompaction,
              id == compaction.responseId
        else { return }
        pendingCompaction = nil
        let success = object["success"] as? Bool == true
        runtimeStatus = "ready"
        hasActiveCheckpoint = false
        onStatus?(project, threadId, runtimeStatus, success ? nil : "Context compaction failed")
        onCompaction?(project, threadId, compaction.commandId, success)
    }

    private func consumeNewSessionResponse(_ object: [String: Any], project: URL, threadId: String) {
        guard object["type"] as? String == "response",
              let id = object["id"] as? String,
              let pending = pendingNewSession,
              id == pending.responseId
        else { return }
        pendingNewSession = nil
        guard object["success"] as? Bool != false else {
            onNewSession?(project, threadId, pending.commandId, false, false)
            return
        }
        let cancelled = (object["data"] as? [String: Any])?["cancelled"] as? Bool ?? false
        guard !cancelled else {
            onNewSession?(project, threadId, pending.commandId, true, true)
            return
        }
        do {
            runtimeStatus = "starting"
            bootstrapPending.removeAll()
            latestState = nil
            latestModels = nil
            latestSettings = nil
            try requestBootstrapStateAndMessages()
            onNewSession?(project, threadId, pending.commandId, false, true)
        } catch {
            onNewSession?(project, threadId, pending.commandId, false, false)
            onError?("runtime-new-session", "Jarvis could not hydrate the new session.")
        }
    }

    private func consumeCloneSessionResponse(_ object: [String: Any], project: URL, threadId: String) {
        guard object["type"] as? String == "response",
              let id = object["id"] as? String,
              let pending = pendingCloneSession,
              id == pending.responseId
        else { return }
        pendingCloneSession = nil
        guard object["success"] as? Bool != false else {
            onCloneSession?(project, threadId, pending.commandId, false, false)
            return
        }
        let cancelled = (object["data"] as? [String: Any])?["cancelled"] as? Bool ?? false
        guard !cancelled else {
            onCloneSession?(project, threadId, pending.commandId, true, true)
            return
        }
        do {
            runtimeStatus = "starting"
            bootstrapPending.removeAll()
            latestState = nil
            latestModels = nil
            latestSettings = nil
            try requestBootstrapStateAndMessages()
            onCloneSession?(project, threadId, pending.commandId, false, true)
        } catch {
            onCloneSession?(project, threadId, pending.commandId, false, false)
            onError?("runtime-clone", "Jarvis could not hydrate the cloned session.")
        }
    }

    private func consumeForkSessionResponse(_ object: [String: Any], project: URL, threadId: String) {
        guard object["type"] as? String == "response",
              let id = object["id"] as? String,
              let pending = pendingForkSession,
              id == pending.responseId
        else { return }
        pendingForkSession = nil
        guard object["success"] as? Bool != false else {
            onForkSession?(project, threadId, pending.commandId, false, false)
            return
        }
        let cancelled = (object["data"] as? [String: Any])?["cancelled"] as? Bool ?? false
        guard !cancelled else {
            onForkSession?(project, threadId, pending.commandId, true, true)
            return
        }
        do {
            runtimeStatus = "starting"
            bootstrapPending.removeAll()
            latestState = nil
            latestModels = nil
            latestSettings = nil
            try requestBootstrapStateAndMessages()
            onForkSession?(project, threadId, pending.commandId, false, true)
        } catch {
            onForkSession?(project, threadId, pending.commandId, false, false)
            onError?("runtime-fork", "Jarvis could not hydrate the forked session.")
        }
    }

    private func consumeStatsResponse(_ object: [String: Any], project: URL, threadId: String) {
        guard object["type"] as? String == "response",
              let id = object["id"] as? String,
              let pending = pendingStats,
              id == pending.responseId
        else { return }
        pendingStats = nil
        guard let stats = RuntimeStatsSnapshot(response: object) else {
            onError?("runtime-stats-unavailable", "Jarvis returned invalid session statistics.")
            return
        }
        onStats?(project, threadId, stats)
    }

    private func consumeLastAssistantTextResponse(_ object: [String: Any], project: URL, threadId: String) {
        guard object["type"] as? String == "response",
              let id = object["id"] as? String,
              let pending = pendingLastAssistantText,
              id == pending.responseId
        else { return }
        pendingLastAssistantText = nil
        guard object["success"] as? Bool == true,
              let text = RuntimeLastAssistantTextSnapshot(response: object)
        else {
            onError?("runtime-last-assistant-text-unavailable", "Jarvis returned an invalid last assistant text snapshot.")
            return
        }
        onLastAssistantText?(project, threadId, text)
    }

    private func consumeForkMessagesResponse(_ object: [String: Any], project: URL, threadId: String) {
        guard object["type"] as? String == "response",
              let id = object["id"] as? String,
              let pending = pendingForkMessages,
              id == pending.responseId
        else { return }
        pendingForkMessages = nil
        guard object["success"] as? Bool == true,
              let data = object["data"] as? [String: Any],
              let messages = data["messages"] as? [[String: Any]],
              messages.count <= 512,
              messages.allSatisfy({
                  guard let entryId = $0["entryId"] as? String,
                        let text = $0["text"] as? String else { return false }
                  return !entryId.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && entryId.count <= 200 &&
                    !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && text.count <= 20_000
              })
        else {
            onError?("runtime-fork-messages-unavailable", "Jarvis returned an invalid fork message index.")
            return
        }
        onForkMessages?(project, threadId, messages)
    }

    private func consumeCommandsResponse(_ object: [String: Any], project: URL, threadId: String) {
        guard object["type"] as? String == "response",
              let id = object["id"] as? String,
              let pending = pendingCommands,
              id == pending.responseId
        else { return }
        pendingCommands = nil
        guard object["success"] as? Bool == true,
              let data = object["data"] as? [String: Any],
              let commands = data["commands"] as? [[String: Any]],
              commands.count <= 128,
              commands.allSatisfy({ command in
                  guard let name = command["name"] as? String,
                        let description = command["description"] as? String,
                        let source = command["source"] as? String else { return false }
                  let sourceInfo = command["sourceInfo"] as? String ??
                    (command["sourceInfo"] as? [String: Any])?["path"] as? String
                  return !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && name.count <= 128 &&
                    !description.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && description.count <= 500 &&
                    ["extension", "prompt", "skill"].contains(source) &&
                    (sourceInfo == nil || sourceInfo!.count <= 500)
              })
        else {
            onError?("runtime-commands-unavailable", "Jarvis returned an invalid command catalog.")
            return
        }
        let normalizedCommands = commands.map { command -> [String: Any] in
            var normalized = command
            if let sourceInfo = command["sourceInfo"] as? [String: Any] {
                normalized["sourceInfo"] = sourceInfo["path"] as? String ?? NSNull()
            } else if normalized["sourceInfo"] == nil {
                normalized["sourceInfo"] = NSNull()
            }
            return normalized
        }
        onCommands?(project, threadId, normalizedCommands)
    }

    private func consumeHtmlExportResponse(_ object: [String: Any], project: URL, threadId: String) {
        guard object["type"] as? String == "response",
              let id = object["id"] as? String,
              let pending = pendingHtmlExport,
              id == pending.responseId
        else { return }
        pendingHtmlExport = nil
        guard object["success"] as? Bool == true,
              let data = object["data"] as? [String: Any],
              let path = data["path"] as? String,
              !path.isEmpty
        else {
            onHtmlExport?(project, threadId, pending.commandId, nil, false)
            return
        }
        onHtmlExport?(project, threadId, pending.commandId, path, true)
    }

    private func consumeSettingsResponse(_ object: [String: Any], project: URL, threadId: String) {
        guard object["type"] as? String == "response", let id = object["id"] as? String else { return }

        if let mutation = pendingMutation, id == mutation.responseId {
            if object["success"] as? Bool == false {
                pendingMutation = nil
                onSettingsError?(project, threadId, mutation.commandId, "runtime-settings-rpc-failed",
                                 "Jarvis rejected the runtime settings change.")
                return
            }
            do {
                try write(["id": mutation.refreshId, "type": "get_state"])
            } catch {
                pendingMutation = nil
                onSettingsError?(project, threadId, mutation.commandId, "runtime-settings-rpc-failed",
                                 "Jarvis could not request updated runtime settings.")
            }
            return
        }
        if let mutation = pendingMutation, id == mutation.refreshId {
            pendingMutation = nil
            guard object["success"] as? Bool != false, let data = object["data"] as? [String: Any] else {
                onSettingsError?(project, threadId, mutation.commandId, "runtime-settings-rpc-failed",
                                 "Jarvis did not return updated runtime settings.")
                return
            }
            latestState = data
            captureSessionState(object, project: project, threadId: threadId)
            if !emitSettings(project: project, threadId: threadId) {
                onSettingsError?(project, threadId, mutation.commandId, "runtime-settings-unavailable",
                                 "Jarvis returned invalid runtime settings.")
            }
            return
        }

        guard var refresh = pendingRefresh, id == refresh.stateId || id == refresh.modelsId else { return }
        if object["success"] as? Bool == false {
            pendingRefresh = nil
            onSettingsError?(project, threadId, refresh.commandId, "runtime-settings-rpc-failed",
                             "Jarvis could not refresh runtime settings.")
            return
        }
        if id == refresh.stateId {
            guard let state = object["data"] as? [String: Any] else {
                pendingRefresh = nil
                onSettingsError?(project, threadId, refresh.commandId, "runtime-settings-unavailable",
                                 "Jarvis returned invalid runtime settings.")
                return
            }
            refresh.state = state
        } else {
            guard let data = object["data"] as? [String: Any],
                  let models = data["models"] as? [[String: Any]]
            else {
                pendingRefresh = nil
                onSettingsError?(project, threadId, refresh.commandId, "runtime-settings-unavailable",
                                 "Jarvis returned invalid runtime settings.")
                return
            }
            refresh.models = models
        }
        pendingRefresh = refresh
        guard let state = refresh.state, let models = refresh.models else { return }
        pendingRefresh = nil
        latestState = state
        latestModels = models
        if !emitSettings(project: project, threadId: threadId) {
            onSettingsError?(project, threadId, refresh.commandId, "runtime-settings-unavailable",
                             "Jarvis returned invalid runtime settings.")
        }
    }

    @discardableResult
    private func emitSettings(project: URL, threadId: String) -> Bool {
        guard let latestState, let latestModels,
              let snapshot = try? RuntimeSettingsProjector.project(state: latestState, models: latestModels)
        else { return false }
        latestSettings = snapshot
        onSettings?(project, threadId, snapshot)
        return true
    }

    private func requireRuntimeReady() throws {
        guard isRunning, runtimeStatus == "ready" else {
            throw RuntimeSettingsSupervisorError.unavailable
        }
    }

    private func requireSettingsReady() throws {
        try requireRuntimeReady()
        guard latestSettings != nil else { throw RuntimeSettingsSupervisorError.unavailable }
    }

    private func failBootstrap(_ message: String, project: URL, threadId: String) {
        guard !bootstrapFailed else { return }
        bootstrapFailed = true
        runtimeStatus = "failed"
        appendRuntimeLog(
            category: "recovery",
            event: "bootstrap-failed",
            detail: redactRuntimeLogText(message),
            payload: ["checkpointActive": hasActiveCheckpoint, "reason": "runtime-session-restore"],
            project: project,
            threadId: threadId
        )
        if hasActiveCheckpoint {
            onLifecycle?(project, threadId, "active", "interrupted", "runtime-failed")
        } else {
            onLifecycle?(project, threadId, nil, nil, nil)
        }
        onStatus?(project, threadId, runtimeStatus, message)
        onError?("runtime-session-restore", message)
    }

    private func captureSessionState(_ object: [String: Any], project: URL, threadId: String) {
        guard object["success"] as? Bool != false,
              let data = object["data"] as? [String: Any]
        else { return }
        onSessionState?(
            project,
            threadId,
            data["sessionId"] as? String,
            data["sessionFile"] as? String,
            data["sessionName"] as? String
        )
    }

    private func consumeStderrLine(_ line: Data, project: URL, threadId: String, generation: UUID) {
        guard let text = String(data: line, encoding: .utf8), !text.isEmpty else { return }
        appendRuntimeLog(
            category: "stderr",
            event: "line",
            detail: redactRuntimeLogText(text),
            project: project,
            threadId: threadId
        )
        DispatchQueue.main.async { [weak self] in
            guard let self, self.processGeneration == generation,
                  self.projectURL == project, self.threadId == threadId else { return }
            self.onStderr?(project, threadId, text)
        }
    }

    private func handleTermination(_ terminated: Process, project: URL, threadId: String, generation: UUID) {
        guard process === terminated, processGeneration == generation,
              projectURL == project, self.threadId == threadId else { return }
        if let line = stdoutDecoder.flush() {
            consumeRuntimeLine(line, project: project, threadId: threadId, generation: generation)
        }
        if let line = stderrDecoder.flush() {
            consumeStderrLine(line, project: project, threadId: threadId, generation: generation)
        }
        let code = terminated.terminationStatus
        appendRuntimeLog(
            category: "runtime",
            event: "exit",
            detail: "Jarvis exited unexpectedly",
            payload: ["code": Int(code), "expected": false],
            project: project,
            threadId: threadId
        )
        resetProcessHandles()
        closeSecurityScope()
        runtimeStatus = "failed"
        if hasActiveCheckpoint {
            onLifecycle?(project, threadId, "active", "interrupted", "runtime-exited")
        } else {
            onLifecycle?(project, threadId, nil, nil, nil)
        }
        onStatus?(project, threadId, runtimeStatus, "Jarvis exited unexpectedly")
        onExit?(project, threadId, code, false)
        onError?("runtime-exited", "Jarvis exited unexpectedly with status \(code).")
    }

    private func resetProcessHandles() {
        output?.readabilityHandler = nil
        errorOutput?.readabilityHandler = nil
        try? input?.close()
        try? output?.close()
        try? errorOutput?.close()
        process = nil
        processGeneration = UUID()
        input = nil
        output = nil
        errorOutput = nil
        bootstrapPending.removeAll()
        bootstrapFailed = false
        latestState = nil
        latestModels = nil
        latestSettings = nil
        autoRetryEnabled = nil
        retryMaxAttempts = 0
        pendingMutation = nil
        pendingCompaction = nil
        pendingStats = nil
        pendingLastAssistantText = nil
        pendingForkMessages = nil
        pendingNewSession = nil
        pendingCloneSession = nil
        pendingRefresh = nil
        passiveRefreshId = nil
        automaticallyResolvedRequestIds.removeAll()
        approvalPolicy = .manual
    }

    private func closeSecurityScope() {
        if securityScopeActive { projectURL?.stopAccessingSecurityScopedResource() }
        securityScopeActive = false
        projectURL = nil
        threadId = nil
    }

    private func appendRuntimeLog(
        category: String,
        event: String,
        detail: String? = nil,
        payload: [String: Any]? = nil,
        project: URL? = nil,
        threadId: String? = nil
    ) {
        logStateLock.lock()
        defer { logStateLock.unlock() }
        guard let _ = (project ?? logProjectURL ?? self.projectURL)?.standardizedFileURL,
              let _ = threadId ?? logThreadId ?? self.threadId
        else { return }
        logSequence += 1
        logEntries.append(RuntimeLogEntry(
            sequence: logSequence,
            timestamp: Int64(Date().timeIntervalSince1970 * 1000),
            category: category,
            event: event,
            detail: detail.map(redactRuntimeLogText),
            payload: payload.map(sanitizeRuntimeLogDictionary)
        ))
    }

    /// Prepend the toolchain directories a Finder-launched app does not inherit.
    ///
    /// A GUI process started from Finder gets launchd's minimal PATH
    /// (`/usr/bin:/bin:/usr/sbin:/sbin`), which omits Homebrew and per-user bin
    /// dirs. The installed `jarvis.sh` resolves Python via absolute-path
    /// fallbacks but resolves `node` from PATH only, so without this it fails with
    /// `env: node: No such file or directory`. We prepend the common locations
    /// (skipping any already present, preserving the inherited PATH as the tail)
    /// so `node`/`python3` are discoverable while an explicit user PATH still wins.
    static func augmentedPath(_ inherited: String?) -> String {
        let home = FileManager.default.homeDirectoryForCurrentUser.path
        let candidates = [
            "\(home)/.local/share/jarvis-code/node/bin",
            "/opt/homebrew/bin",
            "/usr/local/bin",
            "\(home)/.local/bin",
        ]
        let existing = (inherited ?? "").split(separator: ":", omittingEmptySubsequences: true).map(String.init)
        var seen = Set(existing)
        var prefix: [String] = []
        for dir in candidates where !seen.contains(dir) {
            prefix.append(dir)
            seen.insert(dir)
        }
        let combined = prefix + existing
        return combined.isEmpty ? "/usr/bin:/bin:/usr/sbin:/sbin" : combined.joined(separator: ":")
    }

    private static func resolveLauncher() -> (executable: URL, arguments: [String]) {
        if let override = ProcessInfo.processInfo.environment["JARVIS_RUNTIME"],
           FileManager.default.isExecutableFile(atPath: override) {
            return (URL(fileURLWithPath: override), ["--mode", "rpc"])
        }

        let installed = FileManager.default.homeDirectoryForCurrentUser
            .appendingPathComponent(".local/share/jarvis-code/jarvis.sh")
        if FileManager.default.isExecutableFile(atPath: installed.path) {
            return (installed, ["--mode", "rpc"])
        }

        return (URL(fileURLWithPath: "/usr/bin/env"), ["jarvis", "--mode", "rpc"])
    }
}

enum RuntimeSupervisorError: Error, LocalizedError {
    case notRunning
    case notReady
    case invalidProject(String)

    var errorDescription: String? {
        switch self {
        case .notRunning:
            return "The Jarvis runtime is not running."
        case .notReady:
            return "Jarvis is not ready to accept a prompt."
        case .invalidProject(let path):
            return "The selected project directory is unavailable: \(path)"
        }
    }
}
