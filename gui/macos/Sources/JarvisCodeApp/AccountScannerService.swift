import Foundation

/// Detects AI provider accounts already authenticated on this machine by probing
/// well-known CLI credential locations. It NEVER reads secret contents — it only
/// checks for the presence of a credential file/dir and reports its path. The
/// renderer receives `DetectedAccount`-shaped values via an `accounts.snapshot`
/// event; it never touches the filesystem itself.
///
/// Registration is a local, additive marker (which detected accounts the user has
/// opted to use in Jarvis). It is persisted in UserDefaults and never transmits a
/// credential — Jarvis defers to each provider CLI's own auth for the actual token.
struct DetectedAccount {
    let provider: String
    let label: String
    let source: String
    let credentialPath: String?
    let authKind: String   // "oauth" | "api-key" | "unknown"
    var registered: Bool

    /// Stable identity used to match against the registration set + renderer keys.
    var key: String { "\(provider)::\(source)" }

    /// JSON dictionary matching the renderer's `DetectedAccount` contract shape.
    var eventPayload: [String: Any] {
        var dict: [String: Any] = [
            "provider": provider,
            "label": label,
            "source": source,
            "registered": registered,
            "authKind": authKind,
        ]
        if let credentialPath { dict["credentialPath"] = credentialPath }
        return dict
    }
}

/// One probe: where a provider's CLI stores its auth, and how to label it.
private struct AccountProbe {
    let provider: String
    let label: String
    let source: String
    let authKind: String
    /// Path relative to the user's home directory.
    let relativePath: String
    /// If true the path is a directory; otherwise a file.
    let isDirectory: Bool
}

final class AccountScannerService {
    private let fileManager: FileManager
    private let homeDirectory: URL
    private let defaults: UserDefaults
    private let registeredKey = "jarvis.accounts.registered"

    /// Well-known credential locations for the CLI agents Jarvis can drive.
    /// Extend this list as new provider CLIs are supported — the renderer needs
    /// no change, since it renders whatever the scan reports.
    private static let probes: [AccountProbe] = [
        AccountProbe(provider: "anthropic", label: "Claude", source: "claude-cli", authKind: "oauth", relativePath: ".claude/.credentials.json", isDirectory: false),
        AccountProbe(provider: "openai", label: "Codex (ChatGPT)", source: "codex-auth", authKind: "oauth", relativePath: ".codex/auth.json", isDirectory: false),
        AccountProbe(provider: "openai", label: "OpenAI API key", source: "openai-cli", authKind: "api-key", relativePath: ".config/openai/auth.json", isDirectory: false),
        AccountProbe(provider: "google", label: "gcloud ADC", source: "gcloud", authKind: "oauth", relativePath: ".config/gcloud/application_default_credentials.json", isDirectory: false),
        AccountProbe(provider: "google", label: "Gemini CLI", source: "gemini-cli", authKind: "oauth", relativePath: ".gemini/oauth_creds.json", isDirectory: false),
        AccountProbe(provider: "github", label: "GitHub Copilot", source: "copilot-cli", authKind: "oauth", relativePath: ".config/github-copilot/hosts.json", isDirectory: false),
    ]

    init(
        fileManager: FileManager = .default,
        homeDirectory: URL? = nil,
        defaults: UserDefaults = .standard
    ) {
        self.fileManager = fileManager
        self.homeDirectory = homeDirectory ?? fileManager.homeDirectoryForCurrentUser
        self.defaults = defaults
    }

    /// Probe every known location and return the accounts that exist, with their
    /// registration flag resolved from the local set. Pure filesystem existence
    /// checks — no file contents are read.
    func detect() -> [DetectedAccount] {
        let registered = registeredKeys()
        var found: [DetectedAccount] = []
        for probe in Self.probes {
            let url = homeDirectory.appendingPathComponent(probe.relativePath)
            var isDir: ObjCBool = false
            guard fileManager.fileExists(atPath: url.path, isDirectory: &isDir) else { continue }
            guard isDir.boolValue == probe.isDirectory else { continue }
            let account = DetectedAccount(
                provider: probe.provider,
                label: probe.label,
                source: probe.source,
                credentialPath: displayPath(url),
                authKind: probe.authKind,
                registered: registered.contains("\(probe.provider)::\(probe.source)")
            )
            found.append(account)
        }
        return found
    }

    /// Mark a detected account registered (opt-in). Returns the refreshed list so
    /// the caller can emit an updated snapshot.
    @discardableResult
    func register(provider: String, source: String) -> [DetectedAccount] {
        var set = registeredKeys()
        set.insert("\(provider)::\(source)")
        defaults.set(Array(set), forKey: registeredKey)
        return detect()
    }

    private func registeredKeys() -> Set<String> {
        let stored = defaults.array(forKey: registeredKey) as? [String] ?? []
        return Set(stored)
    }

    /// Collapse the real home path to a "~/…" display form so an absolute host
    /// path is never surfaced to the renderer.
    private func displayPath(_ url: URL) -> String {
        let home = homeDirectory.path
        if url.path.hasPrefix(home) {
            return "~" + url.path.dropFirst(home.count)
        }
        return url.lastPathComponent
    }
}
