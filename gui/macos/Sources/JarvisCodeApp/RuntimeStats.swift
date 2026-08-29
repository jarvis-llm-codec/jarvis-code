import Foundation

struct RuntimeStatsSnapshot: Equatable {
    let sessionId: String
    let userMessages: Int
    let assistantMessages: Int
    let toolCalls: Int
    let toolResults: Int
    let totalMessages: Int
    let inputTokens: Int
    let outputTokens: Int
    let cacheReadTokens: Int
    let cacheWriteTokens: Int
    let totalTokens: Int
    let cost: Double
    let contextTokens: Int?
    let contextWindow: Int?
    let contextPercent: Double?

    init?(response: [String: Any]) {
        guard let data = response["data"] as? [String: Any],
              let sessionId = data["sessionId"] as? String, !sessionId.isEmpty,
              let userMessages = Self.nonNegativeInt(data["userMessages"]),
              let assistantMessages = Self.nonNegativeInt(data["assistantMessages"]),
              let toolCalls = Self.nonNegativeInt(data["toolCalls"]),
              let toolResults = Self.nonNegativeInt(data["toolResults"]),
              let totalMessages = Self.nonNegativeInt(data["totalMessages"]),
              let tokens = data["tokens"] as? [String: Any],
              let inputTokens = Self.nonNegativeInt(tokens["input"]),
              let outputTokens = Self.nonNegativeInt(tokens["output"]),
              let cacheReadTokens = Self.nonNegativeInt(tokens["cacheRead"]),
              let cacheWriteTokens = Self.nonNegativeInt(tokens["cacheWrite"]),
              let totalTokens = Self.nonNegativeInt(tokens["total"]),
              let cost = data["cost"] as? Double, cost.isFinite, cost >= 0
        else { return nil }

        var contextTokens: Int?
        var contextWindow: Int?
        var contextPercent: Double?
        if let context = data["contextUsage"] as? [String: Any] {
            guard let tokens = Self.nonNegativeInt(context["tokens"]),
                  let window = Self.positiveInt(context["contextWindow"]),
                  let percent = context["percent"] as? Double,
                  percent.isFinite, (0...1).contains(percent)
            else { return nil }
            contextTokens = tokens
            contextWindow = window
            contextPercent = percent
        }

        self.sessionId = sessionId
        self.userMessages = userMessages
        self.assistantMessages = assistantMessages
        self.toolCalls = toolCalls
        self.toolResults = toolResults
        self.totalMessages = totalMessages
        self.inputTokens = inputTokens
        self.outputTokens = outputTokens
        self.cacheReadTokens = cacheReadTokens
        self.cacheWriteTokens = cacheWriteTokens
        self.totalTokens = totalTokens
        self.cost = cost
        self.contextTokens = contextTokens
        self.contextWindow = contextWindow
        self.contextPercent = contextPercent
    }

    var eventPayload: [String: Any] {
        var payload: [String: Any] = [
            "type": "runtime.stats",
            "sessionId": sessionId,
            "userMessages": userMessages,
            "assistantMessages": assistantMessages,
            "toolCalls": toolCalls,
            "toolResults": toolResults,
            "totalMessages": totalMessages,
            "tokens": [
                "input": inputTokens,
                "output": outputTokens,
                "cacheRead": cacheReadTokens,
                "cacheWrite": cacheWriteTokens,
                "total": totalTokens,
            ],
            "cost": cost,
        ]
        if let contextTokens, let contextWindow, let contextPercent {
            payload["contextUsage"] = ["tokens": contextTokens, "contextWindow": contextWindow, "percent": contextPercent]
        }
        return payload
    }

    private static func nonNegativeInt(_ value: Any?) -> Int? {
        guard let value = value as? Int, value >= 0 else { return nil }
        return value
    }

    private static func positiveInt(_ value: Any?) -> Int? {
        guard let value = nonNegativeInt(value), value > 0 else { return nil }
        return value
    }
}
