import Foundation

struct RuntimeLastAssistantTextSnapshot {
    let text: String
    let updatedAt: Int

    init?(response: [String: Any]) {
        guard let data = response["data"] as? [String: Any],
              let text = data["text"] as? String, !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, text.count <= 20_000,
              let updatedAt = Self.nonNegativeInt(data["updatedAt"])
        else { return nil }

        self.text = text
        self.updatedAt = updatedAt
    }

    var eventPayload: [String: Any] {
        [
            "type": "runtime.lastAssistantText",
            "text": text,
            "updatedAt": updatedAt,
        ]
    }

    private static func nonNegativeInt(_ value: Any?) -> Int? {
        guard let value = value as? Int, value >= 0 else { return nil }
        return value
    }
}
