# 2026-08-29 — Native AI account scanner (accounts.detect / accounts.register)

## What was added
A native host implementation of the accounts-detection contract introduced on the
renderer side (`accounts.detect` / `accounts.register` commands, `accounts.snapshot`
event).

- **`macos/Sources/JarvisCodeApp/AccountScannerService.swift`** (new)
  - Probes well-known CLI credential locations under the user's home:
    - `anthropic` → `~/.claude/.credentials.json` (oauth)
    - `openai` → `~/.codex/auth.json` (oauth), `~/.config/openai/auth.json` (api-key)
    - `google` → `~/.config/gcloud/application_default_credentials.json` (oauth), `~/.gemini/oauth_creds.json` (oauth)
    - `github` → `~/.config/github-copilot/hosts.json` (oauth)
  - **Never reads secret contents** — only `FileManager.fileExists` + a `~/…` display path.
  - Registration is a local opt-in marker in `UserDefaults` (`jarvis.accounts.registered`);
    it transmits no credential — Jarvis defers to each provider CLI's own auth.
  - Extend `probes` to support new provider CLIs; the renderer needs no change.

- **`macos/Sources/JarvisCodeApp/HostContracts.swift`**
  - `HostCommandType`: added `accountsDetect = "accounts.detect"`, `accountsRegister = "accounts.register"`.
  - `HostCommand`: added `source: String?`; decoder extracts `provider`+`source` for register,
    nothing for detect.

- **`macos/Sources/JarvisCodeApp/NativeHostController.swift`**
  - Injects `AccountScannerService`.
  - First (project-independent) command switch handles both cases and calls
    `emitAccountsSnapshot(...)`.
  - `emitAccountsSnapshot` posts `{ type: "accounts.snapshot", scanning: false, scannedAt, accounts:[…] }`
    matching the renderer `AccountsSnapshot` / `DetectedAccount` shape exactly.

## Contract alignment (renderer ↔ native)
- Command names + fields match `src/contracts/host-contract.ts` (`accounts.detect`,
  `accounts.register { provider, source }`).
- Event `accounts.snapshot` payload keys match `DetectedAccount`
  (`provider, label, source, credentialPath?, registered, authKind`).
- `DetectedAccount.eventPayload` emits camelCase keys identical to the TS interface.

## Verification status
- **Swift build is sandbox-blocked in this environment**: `swift build` fails at the
  manifest-compile step with `sandbox-exec: sandbox_apply: Operation not permitted`.
  Compilation + a native unit test for `AccountScannerService.detect()` must run in a
  build-capable macOS environment.
- Syntax/consistency reviewed by hand:
  - First command switch is exhaustive over `HostCommandType`; both new cases are present.
  - Second (project-scoped) switch has a `default:` and is not reached by accounts commands.
  - `source` threaded through struct + decoder + initializer.
- Renderer side is fully unit-tested (`accounts-state.test.ts`, 4 tests) and the
  end-to-end wiring is exercised via the preview harness.

## Follow-up for a build-capable env
1. `cd macos && swift build` to compile.
2. Add `AccountScannerServiceTests` (inject a temp `homeDirectory` + `UserDefaults`,
   create fake credential files, assert `detect()` finds them and `register` flips the flag).
3. Package the `.app` and verify a real scan on a machine with Claude/Codex/gcloud signed in.
