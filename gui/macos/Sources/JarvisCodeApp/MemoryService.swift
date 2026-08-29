import Foundation

/// Native JLC memory bridge.
///
/// Reads the durable `JARVIS.md` for the selected project (the native host owns
/// filesystem access; the renderer only inspects) and parses its canonical
/// sections. Section writes and recall are proxied to the JLC sidecar's HTTP
/// API (`/update_jarvis_md`, `/recall`) — the same endpoints `jarvis-code`'s pi
/// extension calls — so the GUI never re-implements the memory engine.
///
/// Sidecar base URL resolves from `$JLC_SIDECAR_URL`, else `http://127.0.0.1:8765`.
struct MemoryService {
    /// Canonical JARVIS.md sections, in display order. Mirrors the sidecar's
    /// `memory_files.CANONICAL_SECTIONS`.
    static let canonicalSections: [(field: String, title: String)] = [
        ("NOW", "NOW — Current Active Task"),
        ("MAP", "MAP — Project Map and Symbol Index"),
        ("LAW", "LAW — Learned Agent Warnings"),
        ("BAN", "BAN — Forbidden Actions"),
        ("HABIT", "HABIT — User and Project Preferences"),
        ("WHY", "WHY — Why History Yells (Decision Rationale)"),
        ("OMM", "OMM — Oh My Mistake (Failure Retrospectives)"),
        ("RAW", "RAW — Raw Evidence Pointers"),
    ]

    private let session: URLSession
    private let sidecarBaseURL: URL

    init(session: URLSession = .shared) {
        self.session = session
        let raw = ProcessInfo.processInfo.environment["JLC_SIDECAR_URL"]?
            .trimmingCharacters(in: .whitespacesAndNewlines)
        self.sidecarBaseURL = URL(string: (raw?.isEmpty == false ? raw! : "http://127.0.0.1:8765"))
            ?? URL(string: "http://127.0.0.1:8765")!
    }

    // MARK: - Read (local, native-owned)

    struct Section {
        let field: String
        let title: String
        let body: String
    }

    struct Snapshot {
        let present: Bool
        let projectName: String?
        let updatedAt: Double?
        let path: String?
        let sections: [Section]
        let warnings: [String]
    }

    /// Read + parse `<projectURL>/JARVIS.md`. Never throws for a missing file —
    /// returns a `present: false` snapshot so the renderer can show the empty
    /// state. Caps the read at 60 KB to match the sidecar's `read_project_memory`.
    func readSnapshot(projectURL: URL) -> Snapshot {
        let jarvisMd = projectURL.appendingPathComponent("JARVIS.md")
        guard FileManager.default.fileExists(atPath: jarvisMd.path) else {
            return Snapshot(present: false, projectName: projectURL.lastPathComponent,
                            updatedAt: nil, path: jarvisMd.path, sections: [], warnings: [])
        }
        var warnings: [String] = []
        var content: String
        do {
            content = try String(contentsOf: jarvisMd, encoding: .utf8)
        } catch {
            return Snapshot(present: true, projectName: projectURL.lastPathComponent,
                            updatedAt: nil, path: jarvisMd.path, sections: [],
                            warnings: ["failed to read JARVIS.md: \(error.localizedDescription)"])
        }
        if content.count > 60_000 {
            warnings.append("project memory truncated")
            content = String(content.prefix(60_000))
        }

        let sections = Self.canonicalSections.map { def in
            Section(field: def.field, title: def.title,
                    body: Self.sectionBody(in: content, field: def.field))
        }
        return Snapshot(
            present: true,
            projectName: Self.frontmatterValue(in: content, key: "project") ?? projectURL.lastPathComponent,
            updatedAt: Self.epochFromISO(Self.frontmatterValue(in: content, key: "updated")),
            path: jarvisMd.path,
            sections: sections,
            warnings: warnings
        )
    }

    /// Extract a section body: everything after the `## <FIELD>` header (with an
    /// optional `— Description` suffix) up to the next `## ` header or EOF.
    static func sectionBody(in content: String, field: String) -> String {
        let pattern = "(?m)^## \(NSRegularExpression.escapedPattern(for: field))(?:[ \\t]+—[^\\n]*)?[ \\t]*\\n([\\s\\S]*?)(?=^## |\\z)"
        guard let re = try? NSRegularExpression(pattern: pattern) else { return "" }
        let ns = content as NSString
        guard let match = re.firstMatch(in: content, range: NSRange(location: 0, length: ns.length)),
              match.numberOfRanges >= 2 else { return "" }
        return ns.substring(with: match.range(at: 1)).trimmingCharacters(in: .whitespacesAndNewlines)
    }

    static func frontmatterValue(in content: String, key: String) -> String? {
        let pattern = "(?m)^\(NSRegularExpression.escapedPattern(for: key)):[ \\t]*([^\\n]+)$"
        guard let re = try? NSRegularExpression(pattern: pattern) else { return nil }
        let ns = content as NSString
        guard let match = re.firstMatch(in: content, range: NSRange(location: 0, length: ns.length)),
              match.numberOfRanges >= 2 else { return nil }
        return ns.substring(with: match.range(at: 1)).trimmingCharacters(in: .whitespaces)
    }

    static func epochFromISO(_ iso: String?) -> Double? {
        guard let iso else { return nil }
        let f = ISO8601DateFormatter()
        return f.date(from: iso).map { $0.timeIntervalSince1970 * 1000 }
    }

    // MARK: - Write / recall (sidecar proxy)

    enum MemoryError: Error {
        case sidecarUnavailable(String)
        case sidecarStatus(Int, String)
        case malformedResponse
    }

    /// Proxy a section edit to the sidecar `POST /update_jarvis_md`. The sidecar
    /// owns the atomic write + `updated:` frontmatter bump. `projectPath` is the
    /// registered project's code path.
    @discardableResult
    func updateSection(projectPath: String, field: String, value: String) throws -> [String: Any] {
        try postJSON(path: "/update_jarvis_md",
                     body: ["project_path": projectPath, "field": field, "value": value])
    }

    struct RecallResult {
        let query: String
        let text: String
        let fragments: [[String: Any]]
        let confidence: String
    }

    /// Proxy a recall query to the sidecar `POST /recall` and normalize the
    /// first result into the renderer's `MemoryRecallResult` shape.
    func recall(query: String) throws -> RecallResult {
        let data = try postJSON(path: "/recall", body: ["queries": [query], "top_k": 5])
        guard let results = data["results"] as? [[String: Any]], let first = results.first else {
            return RecallResult(query: query, text: "", fragments: [], confidence: "NONE")
        }
        let confidence = (first["confidence"] as? String) ?? "LOW"
        return RecallResult(
            query: query,
            text: (first["text"] as? String) ?? "",
            fragments: (first["fragments"] as? [[String: Any]]) ?? [],
            confidence: confidence.uppercased()
        )
    }

    // MARK: - HTTP

    private func postJSON(path: String, body: [String: Any]) throws -> [String: Any] {
        var request = URLRequest(url: sidecarBaseURL.appendingPathComponent(String(path.dropFirst())))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "content-type")
        if let pairId = ProcessInfo.processInfo.environment["JARVIS_PAIR_ID"]?
            .trimmingCharacters(in: .whitespacesAndNewlines), !pairId.isEmpty {
            request.setValue(pairId, forHTTPHeaderField: "X-Jarvis-Pair")
        }
        request.httpBody = try JSONSerialization.data(withJSONObject: body)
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

        if let resultError { throw MemoryError.sidecarUnavailable(resultError.localizedDescription) }
        guard let http = resultResponse as? HTTPURLResponse, let data = resultData else {
            throw MemoryError.malformedResponse
        }
        guard (200..<300).contains(http.statusCode) else {
            throw MemoryError.sidecarStatus(http.statusCode, String(data: data, encoding: .utf8) ?? "")
        }
        guard let json = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw MemoryError.malformedResponse
        }
        return json
    }
}
