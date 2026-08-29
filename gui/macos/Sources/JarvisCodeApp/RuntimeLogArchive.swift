import Foundation

enum RuntimeLogExportError: Error, LocalizedError {
    case unavailable
    case scope

    var errorDescription: String? {
        switch self {
        case .unavailable:
            return "No structured runtime log is available for export."
        case .scope:
            return "The requested runtime log export does not match the selected project and thread."
        }
    }
}

struct RuntimeLogEntry {
    let sequence: Int
    let timestamp: Int64
    let category: String
    let event: String
    let detail: String?
    let payload: [String: Any]?

    func jsonObject(projectPath: String, threadId: String) -> [String: Any] {
        var object: [String: Any] = [
            "sequence": sequence,
            "timestamp": timestamp,
            "category": category,
            "event": event,
            "projectPath": projectPath,
            "threadId": threadId,
        ]
        if let detail { object["detail"] = redactRuntimeLogText(detail) }
        if let payload { object["payload"] = sanitizeRuntimeLogDictionary(payload) }
        return object
    }
}

struct RuntimeLogArchive {
    let schemaVersion = 1
    let exportedAt: Int64
    let projectPath: String
    let threadId: String
    let entries: [RuntimeLogEntry]

    func jsonData() throws -> Data {
        let payload: [String: Any] = [
            "schemaVersion": schemaVersion,
            "exportedAt": exportedAt,
            "projectPath": projectPath,
            "threadId": threadId,
            "entries": entries.map { $0.jsonObject(projectPath: projectPath, threadId: threadId) },
        ]
        return try JSONSerialization.data(withJSONObject: payload, options: [.sortedKeys, .prettyPrinted])
    }
}

private let runtimeLogSensitiveKeys: Set<String> = [
    "bookmark",
    "bookmarks",
    "content",
    "credentials",
    "credential",
    "message",
    "messages",
    "password",
    "payload",
    "prompt",
    "rawprompt",
    "sessionpath",
    "sessionfile",
    "secret",
    "token",
    "tokens",
    "value",
]

func sanitizeRuntimeLogPayload(_ value: Any?, key: String? = nil) -> Any? {
    guard let value else { return nil }
    if value is NSNull { return NSNull() }
    if let dictionary = value as? [String: Any] {
        var sanitized: [String: Any] = [:]
        for (nestedKey, nestedValue) in dictionary {
            if isSensitiveRuntimeLogKey(nestedKey) {
                sanitized[nestedKey] = "[redacted]"
            } else if let nested = sanitizeRuntimeLogPayload(nestedValue, key: nestedKey) {
                sanitized[nestedKey] = nested
            }
        }
        return sanitized
    }
    if let array = value as? [Any] {
        return array.compactMap { sanitizeRuntimeLogPayload($0) }
    }
    if let string = value as? String {
        return isSensitiveRuntimeLogKey(key) ? "[redacted]" : redactRuntimeLogText(string)
    }
    if let number = value as? NSNumber {
        return number
    }
    return String(describing: value)
}

func sanitizeRuntimeLogDictionary(_ dictionary: [String: Any]) -> [String: Any] {
    var sanitized: [String: Any] = [:]
    for (key, value) in dictionary {
        if let sanitizedValue = sanitizeRuntimeLogPayload(value, key: key) {
            sanitized[key] = sanitizedValue
        }
    }
    return sanitized
}

func redactRuntimeLogText(_ text: String) -> String {
    let patterns = [
        #"(?i)(authorization:\s*bearer\s+)([^\s]+)"#,
        #"(?i)(\b(?:access|refresh|session)?_?token\b\s*[:=]\s*)([^\s&]+)"#,
        #"(?i)(\b(?:api_?key|password|secret|credential|bookmark)\b\s*[:=]\s*)([^\s&]+)"#,
    ]
    var sanitized = text
    for pattern in patterns {
        guard let regex = try? NSRegularExpression(pattern: pattern) else { continue }
        let range = NSRange(sanitized.startIndex..<sanitized.endIndex, in: sanitized)
        sanitized = regex.stringByReplacingMatches(in: sanitized, options: [], range: range, withTemplate: "$1[redacted]")
    }
    return sanitized
}

private func isSensitiveRuntimeLogKey(_ key: String?) -> Bool {
    guard let key = key?.lowercased(), !key.isEmpty else { return false }
    return runtimeLogSensitiveKeys.contains { key == $0 || key.contains($0) }
}
