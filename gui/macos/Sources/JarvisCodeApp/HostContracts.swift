import Foundation

let hostContractVersion = 14

enum PromptDelivery: String {
    case followUp
    case steer
}

enum QueueMode: String {
    case all
    case oneAtATime = "one-at-a-time"
}

struct RuntimeRetrySnapshot {
    let autoEnabled: Bool?
    let phase: String
    let attempt: Int
    let maxAttempts: Int
    let delayMs: Int
    let errorMessage: String?
    let finalError: String?
}

struct RuntimeBashResult {
    let output: String
    let exitCode: Int?
    let cancelled: Bool
    let truncated: Bool
}

typealias RuntimeStatsHandler = (_ project: URL, _ threadId: String, _ stats: RuntimeStatsSnapshot) -> Void

enum ApprovalPolicy: String, Codable {
    case manual
    case auto
    case skip
}

enum HostCommandType: String {
    case projectChoose = "project.choose"
    case projectSelect = "project.select"
    case projectRename = "project.rename"
    case projectRemove = "project.remove"
    case projectReveal = "project.reveal"
    case threadCreate = "thread.create"
    case threadSelect = "thread.select"
    case threadSetApprovalPolicy = "thread.setApprovalPolicy"
    case runtimeStart = "runtime.start"
    case runtimeStop = "runtime.stop"
    case runtimePrompt = "runtime.prompt"
    case runtimeAbort = "runtime.abort"
    case runtimeCompact = "runtime.compact"
    case runtimeBash = "runtime.bash"
    case runtimeBashAbort = "runtime.bash.abort"
    case runtimeStatsRefresh = "runtime.stats.refresh"
    case runtimeForkMessages = "runtime.forkMessages"
    case runtimeLastAssistantTextRefresh = "runtime.lastAssistantText.refresh"
    case runtimeCommandsRefresh = "runtime.commands.refresh"
    case runtimeNewSession = "runtime.newSession"
    case runtimeClone = "runtime.clone"
    case runtimeFork = "runtime.fork"
    case runtimeExportHtml = "runtime.exportHtml"
    case runtimeRetrySetAuto = "runtime.retry.setAuto"
    case runtimeRetryAbort = "runtime.retry.abort"
    case runtimeQueueSetSteeringMode = "runtime.queue.setSteeringMode"
    case runtimeQueueSetFollowUpMode = "runtime.queue.setFollowUpMode"
    case runtimeCompactionSetAuto = "runtime.compaction.setAuto"
    case runtimeRespondToExtension = "runtime.respondToExtension"
    case runtimeSettingsRefresh = "runtime.settings.refresh"
    case runtimeSettingsSetModel = "runtime.settings.setModel"
    case runtimeSettingsCycleModel = "runtime.settings.cycleModel"
    case runtimeSettingsCycleThinkingLevel = "runtime.settings.cycleThinkingLevel"
    case runtimeSettingsSetThinkingLevel = "runtime.settings.setThinkingLevel"
    case runtimeExportLog = "runtime.exportLog"
    case reviewRefresh = "review.refresh"
    case reviewRevert = "review.revert"
    case artifactRefresh = "artifact.refresh"
    case artifactLoad = "artifact.load"
    case artifactReveal = "artifact.reveal"
    case artifactOpen = "artifact.open"
    case orchestrationRefresh = "orchestration.refresh"
    case accountsDetect = "accounts.detect"
    case accountsRegister = "accounts.register"
    case memoryRefresh = "memory.refresh"
    case memoryUpdateSection = "memory.updateSection"
    case memoryRecall = "memory.recall"
    case runtimeRoleModelsRefresh = "runtime.roleModels.refresh"
    case runtimeRoleModelsSetModel = "runtime.roleModels.setModel"
    case attachmentsPick = "attachments.pick"
    case attachmentsRemove = "attachments.remove"
    case attachmentsClear = "attachments.clear"
    case ideTreeRefresh = "ide.tree.refresh"
    case ideOpen = "ide.open"
    case ideSave = "ide.save"
    case ideRun = "ide.run"
    case browserOpen = "browser.open"
    case browserNavigate = "browser.navigate"
    case browserBack = "browser.back"
    case browserForward = "browser.forward"
    case browserReload = "browser.reload"
    case browserClose = "browser.close"
    case inspectorOpenExternal = "inspector.openExternal"
}

enum ExtensionResponseKind: String {
    case confirm
    case select
    case input
}

struct HostExtensionResponse {
    let kind: ExtensionResponseKind
    let confirmed: Bool?
    let value: String?
}

struct HostCommand {
    let id: String
    let type: HostCommandType
    let projectPath: String?
    let projectId: String?
    let threadId: String?
    let entryId: String?
    let policy: ApprovalPolicy?
    let text: String?
    let command: String?
    let delivery: PromptDelivery?
    let retryEnabled: Bool?
    let compactionEnabled: Bool?
    let queueMode: QueueMode?
    let customInstructions: String?
    let requestId: String?
    let response: HostExtensionResponse?
    let provider: String?
    let modelId: String?
    let thinkingLevel: ThinkingLevel?
    let path: String?
    let artifactId: String?
    let url: String?
    let source: String?
    let field: String?
    let value: String?
    let query: String?
    let role: String?
    let attachmentId: String?
    let nodeId: String?
    let documentId: String?
    let tabId: String?
}

enum HostCommandValidationError: Error, Equatable {
    case malformed
    case unsupportedVersion(Int)
    case unknownCommand(String)
    case missingField(String)
    case invalidField(String)
}

enum HostCommandDecoder {
    static func decode(_ body: Any) throws -> HostCommand {
        guard let body = body as? [String: Any] else { throw HostCommandValidationError.malformed }
        let id = try requiredString(body, "id")
        guard let version = body["contractVersion"] as? Int else {
            throw HostCommandValidationError.missingField("contractVersion")
        }
        guard version == hostContractVersion else { throw HostCommandValidationError.unsupportedVersion(version) }
        let rawType = try requiredString(body, "type")
        guard let type = HostCommandType(rawValue: rawType) else { throw HostCommandValidationError.unknownCommand(rawType) }

        var projectPath: String?
        var projectId: String?
        var threadId: String?
        var entryId: String?
        var policy: ApprovalPolicy?
        var text: String?
        var command: String?
        var delivery: PromptDelivery?
        var retryEnabled: Bool?
        var compactionEnabled: Bool?
        var queueMode: QueueMode?
        var customInstructions: String?
        var requestId: String?
        var response: HostExtensionResponse?
        var provider: String?
        var modelId: String?
        var thinkingLevel: ThinkingLevel?
        var path: String?
        var artifactId: String?
        var url: String?
        var source: String?
        var field: String?
        var value: String?
        var query: String?
        var role: String?
        var attachmentId: String?
        var nodeId: String?
        var documentId: String?
        var tabId: String?

        switch type {
        case .runtimeStart:
            projectPath = try requiredString(body, "projectPath")
            threadId = try requiredString(body, "threadId")
        case .runtimeLastAssistantTextRefresh:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
        case .projectSelect, .projectRename, .projectRemove, .projectReveal, .threadCreate, .reviewRefresh, .artifactRefresh:
            projectId = try requiredString(body, "projectId")
        case .reviewRevert:
            projectId = try requiredString(body, "projectId")
            path = try requiredString(body, "path")
        case .artifactLoad, .artifactReveal, .artifactOpen:
            projectId = try requiredString(body, "projectId")
            artifactId = try requiredString(body, "artifactId")
        case .threadSelect:
            threadId = try requiredString(body, "threadId")
        case .threadSetApprovalPolicy:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
            let rawPolicy = try requiredString(body, "policy")
            guard let decodedPolicy = ApprovalPolicy(rawValue: rawPolicy) else {
                throw HostCommandValidationError.invalidField("policy")
            }
            policy = decodedPolicy
        case .runtimePrompt:
            text = try requiredString(body, "text")
            if let rawDelivery = body["delivery"] {
                guard let rawDelivery = rawDelivery as? String,
                      let decodedDelivery = PromptDelivery(rawValue: rawDelivery)
                else { throw HostCommandValidationError.invalidField("delivery") }
                delivery = decodedDelivery
            }
        case .runtimeCompact:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
            if let rawInstructions = body["customInstructions"] {
                customInstructions = try boundedString(rawInstructions, key: "customInstructions", maxLength: 2_000)
            }
        case .runtimeBash:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
            command = try boundedString(body["command"] as Any, key: "command", maxLength: 8_000)
        case .runtimeBashAbort, .runtimeStatsRefresh, .runtimeForkMessages, .runtimeCommandsRefresh, .runtimeNewSession, .runtimeClone:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
        case .runtimeFork:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
            entryId = try boundedString(body["entryId"] as Any, key: "entryId", maxLength: 200)
        case .runtimeExportHtml:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
            guard body["path"] == nil else { throw HostCommandValidationError.invalidField("path") }
        case .runtimeRetrySetAuto:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
            guard let enabled = body["enabled"] as? Bool else {
                throw HostCommandValidationError.missingField("enabled")
            }
            retryEnabled = enabled
        case .runtimeRetryAbort:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
        case .runtimeCompactionSetAuto:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
            guard let enabled = body["enabled"] as? Bool else {
                throw HostCommandValidationError.missingField("enabled")
            }
            compactionEnabled = enabled
        case .runtimeQueueSetSteeringMode, .runtimeQueueSetFollowUpMode:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
            let rawMode = try requiredString(body, "mode")
            guard let decodedMode = QueueMode(rawValue: rawMode) else {
                throw HostCommandValidationError.invalidField("mode")
            }
            queueMode = decodedMode
        case .runtimeRespondToExtension:
            requestId = try requiredString(body, "requestId")
            response = try decodeResponse(body["response"])
        case .runtimeSettingsRefresh, .orchestrationRefresh, .runtimeExportLog:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
        case .runtimeSettingsSetModel:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
            provider = try requiredBoundedString(body, "provider")
            modelId = try requiredBoundedString(body, "modelId")
        case .runtimeSettingsCycleModel, .runtimeSettingsCycleThinkingLevel:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
        case .runtimeSettingsSetThinkingLevel:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
            let rawLevel = try requiredString(body, "level")
            guard let decodedLevel = ThinkingLevel(rawValue: rawLevel) else {
                throw HostCommandValidationError.invalidField("level")
            }
            thinkingLevel = decodedLevel
        case .inspectorOpenExternal:
            url = try requiredString(body, "url")
        case .browserOpen:
            url = try requiredString(body, "url")
        case .browserNavigate:
            tabId = try requiredBoundedString(body, "tabId")
            url = try requiredString(body, "url")
        case .browserBack, .browserForward, .browserReload, .browserClose:
            tabId = try requiredBoundedString(body, "tabId")
        case .accountsDetect:
            break
        case .accountsRegister:
            provider = try requiredBoundedString(body, "provider")
            source = try requiredBoundedString(body, "source")
        case .memoryRefresh:
            projectId = try requiredString(body, "projectId")
        case .memoryUpdateSection:
            projectId = try requiredString(body, "projectId")
            let rawField = try requiredString(body, "field")
            let allowed = ["NOW", "MAP", "LAW", "BAN", "HABIT", "WHY", "OMM", "RAW", "DESIGN_BRIEF"]
            guard allowed.contains(rawField) else { throw HostCommandValidationError.invalidField("field") }
            field = rawField
            value = try boundedString(body["value"] as Any, key: "value", maxLength: 60_000)
        case .memoryRecall:
            projectId = try requiredString(body, "projectId")
            query = try requiredBoundedString(body, "query")
        case .runtimeRoleModelsRefresh:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
        case .runtimeRoleModelsSetModel:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
            let rawRole = try requiredString(body, "role")
            guard ["chat", "subagent", "encoder"].contains(rawRole) else {
                throw HostCommandValidationError.invalidField("role")
            }
            role = rawRole
            provider = try requiredBoundedString(body, "provider")
            modelId = try requiredBoundedString(body, "modelId")
        case .attachmentsPick, .attachmentsClear:
            break
        case .attachmentsRemove:
            attachmentId = try requiredBoundedString(body, "attachmentId")
        case .ideTreeRefresh:
            projectId = try requiredString(body, "projectId")
        case .ideOpen:
            projectId = try requiredString(body, "projectId")
            nodeId = try requiredBoundedString(body, "nodeId")
        case .ideSave:
            projectId = try requiredString(body, "projectId")
            documentId = try requiredBoundedString(body, "documentId")
            text = try boundedString(body["text"] as Any, key: "text", maxLength: 5_000_000)
        case .ideRun:
            projectId = try requiredString(body, "projectId")
            threadId = try requiredString(body, "threadId")
            nodeId = try requiredBoundedString(body, "nodeId")
        case .projectChoose, .runtimeStop, .runtimeAbort:
            break
        }

        return HostCommand(
            id: id,
            type: type,
            projectPath: projectPath,
            projectId: projectId,
            threadId: threadId,
            entryId: entryId,
            policy: policy,
            text: text,
            command: command,
            delivery: delivery,
            retryEnabled: retryEnabled,
            compactionEnabled: compactionEnabled,
            queueMode: queueMode,
            customInstructions: customInstructions,
            requestId: requestId,
            response: response,
            provider: provider,
            modelId: modelId,
            thinkingLevel: thinkingLevel,
            path: path,
            artifactId: artifactId,
            url: url,
            source: source,
            field: field,
            value: value,
            query: query,
            role: role,
            attachmentId: attachmentId,
            nodeId: nodeId,
            documentId: documentId,
            tabId: tabId
        )
    }

    private static func requiredString(_ body: [String: Any], _ key: String) throws -> String {
        guard let value = body[key] as? String, !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            throw HostCommandValidationError.missingField(key)
        }
        return value
    }

    private static func requiredBoundedString(_ body: [String: Any], _ key: String) throws -> String {
        let value = try requiredString(body, key)
        guard value.count <= 200 else { throw HostCommandValidationError.invalidField(key) }
        return value
    }

    private static func boundedString(_ value: Any, key: String, maxLength: Int) throws -> String {
        guard let value = value as? String, !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            throw HostCommandValidationError.invalidField(key)
        }
        guard value.count <= maxLength else { throw HostCommandValidationError.invalidField(key) }
        return value
    }

    private static func decodeResponse(_ value: Any?) throws -> HostExtensionResponse {
        guard let value = value as? [String: Any] else {
            throw HostCommandValidationError.missingField("response")
        }
        let rawKind = try requiredString(value, "kind")
        guard let kind = ExtensionResponseKind(rawValue: rawKind) else {
            throw HostCommandValidationError.invalidField("response.kind")
        }
        switch kind {
        case .confirm:
            guard let confirmed = value["confirmed"] as? Bool else {
                throw HostCommandValidationError.missingField("response.confirmed")
            }
            return HostExtensionResponse(kind: kind, confirmed: confirmed, value: nil)
        case .select, .input:
            if value["value"] is NSNull {
                return HostExtensionResponse(kind: kind, confirmed: nil, value: nil)
            }
            guard let responseValue = value["value"] as? String else {
                throw HostCommandValidationError.missingField("response.value")
            }
            return HostExtensionResponse(kind: kind, confirmed: nil, value: responseValue)
        }
    }
}
