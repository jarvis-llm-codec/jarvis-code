import Foundation

enum ThinkingLevel: String, Codable, CaseIterable {
    case off
    case minimal
    case low
    case medium
    case high
    case xhigh
    case max
    case ultra
}

struct RuntimeCurrentModel: Codable, Equatable {
    let provider: String
    let id: String
    let name: String
    let reasoning: Bool

    var key: String { "\(provider)\u{0}\(id)" }
}

struct RuntimeSettingsModel: Codable, Equatable {
    let provider: String
    let id: String
    let name: String
    let reasoning: Bool
    let supportedThinkingLevels: [ThinkingLevel]

    var key: String { "\(provider)\u{0}\(id)" }
}

struct RuntimeSettingsSnapshot: Codable, Equatable {
    let currentModel: RuntimeCurrentModel?
    let thinkingLevel: ThinkingLevel
    let autoCompactionEnabled: Bool
    let availableModels: [RuntimeSettingsModel]

    func event(projectPath: String, threadId: String) -> [String: Any] {
        var payload: [String: Any] = [
            "type": "runtime.settings",
            "projectPath": projectPath,
            "threadId": threadId,
            "thinkingLevel": thinkingLevel.rawValue,
            "autoCompactionEnabled": autoCompactionEnabled,
            "availableModels": availableModels.map { model in
                [
                    "provider": model.provider,
                    "id": model.id,
                    "name": model.name,
                    "reasoning": model.reasoning,
                    "supportedThinkingLevels": model.supportedThinkingLevels.map(\.rawValue),
                ] as [String: Any]
            },
        ]
        if let currentModel {
            payload["currentModel"] = [
                "provider": currentModel.provider,
                "id": currentModel.id,
                "name": currentModel.name,
                "reasoning": currentModel.reasoning,
            ] as [String: Any]
        }
        return payload
    }
}

func runtimeSettingsScopeMatches(
    selectedProjectId: String?,
    storedSelectedThreadId: String?,
    controllerSelectedThreadId: String?,
    requestedProjectId: String,
    requestedThreadId: String,
    runtimeOwnsScope: Bool
) -> Bool {
    selectedProjectId == requestedProjectId &&
        storedSelectedThreadId == requestedThreadId &&
        controllerSelectedThreadId == requestedThreadId &&
        runtimeOwnsScope
}

enum RuntimeSettingsProjectionError: Error, Equatable {
    case malformedState
}

enum RuntimeSettingsProjector {
    static let maximumModels = 256
    private static let maximumStringLength = 200
    private static let baselineReasoningLevels: [ThinkingLevel] = [.off, .minimal, .low, .medium, .high]

    static func project(state: [String: Any], models: [[String: Any]]) throws -> RuntimeSettingsSnapshot {
        let currentModel: RuntimeCurrentModel?
        if state["model"] == nil || state["model"] is NSNull {
            currentModel = nil
        } else {
            guard let projectedModel = projectCurrentModel(state["model"]) else {
                throw RuntimeSettingsProjectionError.malformedState
            }
            currentModel = projectedModel
        }
        guard let rawLevel = state["thinkingLevel"] as? String,
              let thinkingLevel = ThinkingLevel(rawValue: rawLevel)
        else { throw RuntimeSettingsProjectionError.malformedState }
        let autoCompactionEnabled = state["autoCompactionEnabled"] as? Bool ?? true

        var seen = Set<String>()
        var projected: [RuntimeSettingsModel] = []
        for rawModel in models {
            guard projected.count < maximumModels, let model = projectModel(rawModel), seen.insert(model.key).inserted else {
                continue
            }
            projected.append(model)
        }
        return RuntimeSettingsSnapshot(
            currentModel: currentModel,
            thinkingLevel: thinkingLevel,
            autoCompactionEnabled: autoCompactionEnabled,
            availableModels: projected
        )
    }

    private static func projectCurrentModel(_ rawValue: Any?) -> RuntimeCurrentModel? {
        guard let raw = rawValue as? [String: Any],
              let provider = boundedString(raw["provider"]),
              let id = boundedString(raw["id"]),
              let name = boundedString(raw["name"])
        else { return nil }
        guard let reasoning = raw["reasoning"] as? Bool else { return nil }
        return RuntimeCurrentModel(
            provider: provider,
            id: id,
            name: name,
            reasoning: reasoning
        )
    }

    private static func projectModel(_ raw: [String: Any]) -> RuntimeSettingsModel? {
        guard let provider = boundedString(raw["provider"]),
              let id = boundedString(raw["id"]),
              let name = boundedString(raw["name"])
        else { return nil }
        let reasoning = raw["reasoning"] as? Bool ?? false
        let levels = reasoning ? supportedReasoningLevels(raw["thinkingLevelMap"]) : [.off]
        return RuntimeSettingsModel(
            provider: provider,
            id: id,
            name: name,
            reasoning: reasoning,
            supportedThinkingLevels: levels
        )
    }

    private static func supportedReasoningLevels(_ rawMap: Any?) -> [ThinkingLevel] {
        let map = rawMap as? [String: Any]
        var levels = baselineReasoningLevels.filter { level in
            guard let map, let value = map[level.rawValue] else { return true }
            return !(value is NSNull)
        }
        for level in [ThinkingLevel.xhigh, .max, .ultra] {
            if let map, let value = map[level.rawValue], !(value is NSNull) {
                levels.append(level)
            }
        }
        return levels
    }

    private static func boundedString(_ raw: Any?) -> String? {
        guard let value = raw as? String,
              !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
              value.count <= maximumStringLength
        else { return nil }
        return value
    }
}
