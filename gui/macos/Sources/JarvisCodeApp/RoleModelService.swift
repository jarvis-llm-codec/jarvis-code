import Foundation

/// Native bridge for the per-role model harness (chat / subagent / encoder).
///
/// Reads the JLC sidecar's `GET /llmsetting/catalog` to build the renderer's
/// `runtime.roleModels.snapshot`, and proxies a role change to
/// `POST /llmsetting/apply` (the same endpoints `jarvis-code`'s pi extension
/// uses for `set_chat_model` / `set_subagent_model` / `set_encoder_model`).
///
/// Sidecar base URL resolves from `$JLC_SIDECAR_URL`, else `http://127.0.0.1:8765`.
struct RoleModelService {
    /// Roles the GUI exposes. `router` exists in the sidecar but is folded into
    /// the encoder slot for the renderer's three-role model.
    static let roles: [String] = ["chat", "subagent", "encoder"]

    private let session: URLSession
    private let sidecarBaseURL: URL

    init(session: URLSession = .shared) {
        self.session = session
        let raw = ProcessInfo.processInfo.environment["JLC_SIDECAR_URL"]?
            .trimmingCharacters(in: .whitespacesAndNewlines)
        self.sidecarBaseURL = URL(string: (raw?.isEmpty == false ? raw! : "http://127.0.0.1:8765"))
            ?? URL(string: "http://127.0.0.1:8765")!
    }

    struct ModelRef {
        let provider: String
        let id: String
        let name: String
        let reasoning: Bool
    }

    struct Slot {
        let role: String
        let current: ModelRef?
    }

    struct Snapshot {
        let slots: [Slot]
        let availableModels: [ModelRef]
    }

    enum RoleModelError: Error {
        case sidecarUnavailable(String)
        case sidecarStatus(Int, String)
        case malformedResponse
    }

    /// Fetch the catalog and shape it into slots + a flat model list.
    func snapshot() throws -> Snapshot {
        let data = try requestJSON(path: "/llmsetting/catalog", method: "GET", body: nil)
        let providers = (data["providers"] as? [String: Any]) ?? [:]
        var available: [ModelRef] = []
        for (providerId, raw) in providers {
            guard let entry = raw as? [String: Any] else { continue }
            let models = (entry["models"] as? [Any]) ?? []
            for m in models {
                if let id = m as? String {
                    available.append(ModelRef(provider: providerId, id: id, name: id, reasoning: true))
                } else if let obj = m as? [String: Any], let id = obj["id"] as? String {
                    available.append(ModelRef(provider: providerId, id: id,
                                              name: (obj["name"] as? String) ?? id,
                                              reasoning: (obj["reasoning"] as? Bool) ?? true))
                }
            }
        }
        let current = (data["current"] as? [String: Any]) ?? [:]
        let slots = Self.roles.map { role -> Slot in
            // encoder slot reads router first (sidecar folds the two).
            let spec = (current[role] as? String) ?? (role == "encoder" ? (current["router"] as? String) : nil)
            return Slot(role: role, current: Self.parseSpec(spec, catalog: available))
        }
        return Snapshot(slots: slots, availableModels: available)
    }

    /// Apply one role's model via `/llmsetting/apply` with a `provider/model` spec.
    @discardableResult
    func setModel(role: String, provider: String, modelId: String) throws -> [String: Any] {
        let spec = "\(provider)/\(modelId)"
        // encoder writes both encoder and router lanes for consistency.
        var body: [String: Any] = [role: spec]
        if role == "encoder" { body["router"] = spec }
        return try requestJSON(path: "/llmsetting/apply", method: "POST", body: body)
    }

    static func parseSpec(_ spec: String?, catalog: [ModelRef]) -> ModelRef? {
        guard let spec, let slash = spec.firstIndex(of: "/") else { return nil }
        let provider = String(spec[spec.startIndex..<slash])
        let id = String(spec[spec.index(after: slash)...])
        if let hit = catalog.first(where: { $0.provider == provider && $0.id == id }) { return hit }
        return ModelRef(provider: provider, id: id, name: id, reasoning: true)
    }

    // MARK: - HTTP

    private func requestJSON(path: String, method: String, body: [String: Any]?) throws -> [String: Any] {
        var request = URLRequest(url: sidecarBaseURL.appendingPathComponent(String(path.dropFirst())))
        request.httpMethod = method
        if let body {
            request.setValue("application/json", forHTTPHeaderField: "content-type")
            request.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        if let pairId = ProcessInfo.processInfo.environment["JARVIS_PAIR_ID"]?
            .trimmingCharacters(in: .whitespacesAndNewlines), !pairId.isEmpty {
            request.setValue(pairId, forHTTPHeaderField: "X-Jarvis-Pair")
        }
        request.timeoutInterval = 45

        var resultData: Data?
        var resultResponse: URLResponse?
        var resultError: Error?
        let semaphore = DispatchSemaphore(value: 0)
        session.dataTask(with: request) { data, response, error in
            resultData = data; resultResponse = response; resultError = error
            semaphore.signal()
        }.resume()
        _ = semaphore.wait(timeout: .now() + 46)

        if let resultError { throw RoleModelError.sidecarUnavailable(resultError.localizedDescription) }
        guard let http = resultResponse as? HTTPURLResponse, let data = resultData else {
            throw RoleModelError.malformedResponse
        }
        guard (200..<300).contains(http.statusCode) else {
            throw RoleModelError.sidecarStatus(http.statusCode, String(data: data, encoding: .utf8) ?? "")
        }
        guard let json = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw RoleModelError.malformedResponse
        }
        return json
    }
}
