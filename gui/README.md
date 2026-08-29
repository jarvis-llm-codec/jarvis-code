# Jarvis Code Desktop

> **Part of [jarvis-code](../README.md).** This `gui/` subproject is a native desktop client that sits *on top of* the existing Jarvis Code CLI/JLC runtime -- it is an adapter/control surface, not a second agent engine, and it does not modify the CLI. Licensed under the repository's Apache License 2.0 (see the root [`LICENSE`](../LICENSE) and [`NOTICE.md`](../NOTICE.md)).

Jarvis Code Desktop is a macOS-first native client for the local Jarvis Code runtime. The native host uses AppKit and WKWebView; the renderer uses React 19, Astryx, StyleX, and TypeScript.

> **Read first:** [`docs/PRODUCT_MASTER_PLAN.md`](docs/PRODUCT_MASTER_PLAN.md) is the single product/rebuild authority. The current checkout is an uncommitted renderer rebuild with open packaged-runtime and visual gates; the capability inventory below describes native/contract foundation slices, not an accepted current UI.

The repository contains native/contract implementation slices for:

```text
choose or restore a project and persistent thread
  → restore its Jarvis session and timeline
  → start `jarvis --mode rpc` in that directory
  → submit a prompt and stream assistant/tool events
  → choose a durable per-thread Manual / Auto / Skip approval policy
  → select the current Jarvis model and its supported effort level
  → choose Steer next or Follow up while the selected thread is working
  → recover an interrupted thread explicitly and export its redacted structured runtime log
  → inspect scoped session tokens, cost, context, tool, and refresh-time statistics
  → answer or audit extension confirmation, selection, input, and editor requests
  → inspect native structured Git diffs and read-only worktree topology
  → mark a file Reviewed locally or confirm an exact-path Revert to HEAD
  → preview current changed artifacts or open them through the native host
```

Windows is intentionally deferred from the current macOS slice, but the selected Windows direction is now a WinUI 3 + C#/.NET native shell with WebView2 rather than Tauri 2 or Electron. The Windows host must reuse the shared React/Astryx renderer, versioned Host Contract, and Jarvis RPC runtime model.

## Requirements

- macOS 13 or newer
- Xcode Command Line Tools / Swift 5.9+
- Node.js 20.19+
- a working Jarvis Code installation

Astryx is pinned to the currently published beta packages `@astryxdesign/core@0.1.4` and `@astryxdesign/theme-neutral@0.1.4`. App-facing imports go through `src/design-system/` so a future beta upgrade stays localized.

## Development

```bash
npm install
npm run dev
```

The Vite preview uses an in-memory bridge and simulated runtime events. It does not launch the local Jarvis process.

Run all renderer and native checks:

```bash
npm run check
```

The check includes Vitest, TypeScript, ESLint, a production renderer build, native contract probes, and a debug Swift build.

## Build the macOS app

```bash
npm run macos:package
npm run macos:verify-bundle
```

Output:

```text
artifacts/Jarvis Code.app
```

The local artifact is ad-hoc signed and verified. To create a distributable DMG/ZIP without Apple Developer ID, run `npm run macos:release:adhoc`. This produces `artifacts/release/*-adhoc.dmg` and `*-adhoc.zip`; these artifacts are not notarized, so users must Control-click the app and choose **Open**, or use **System Settings > Privacy & Security > Open Anyway** when Gatekeeper blocks the first launch. Only bypass Gatekeeper for artifacts from a trusted source.

For notarized releases, use `DEVELOPER_ID_APPLICATION="Developer ID Application: ..." NOTARY_PROFILE="jarvis-code" npm run macos:release`. That path remains credential-gated and signs with hardened runtime, creates DMG/ZIP artifacts, submits the DMG, and staples/validates the notarization ticket.

The Vite preview is intentionally simulated. A passing preview, build, or structurally verified bundle does not prove the real Finder-launched runtime path. The current open gate is recorded in [`docs/CURRENT_IMPLEMENTATION_STATUS.md`](docs/CURRENT_IMPLEMENTATION_STATUS.md) and [`docs/rebuild-evidence/2026-08-17-verification.md`](docs/rebuild-evidence/2026-08-17-verification.md).

## Runtime discovery

The native supervisor resolves Jarvis in this order:

1. executable path in `JARVIS_RUNTIME`
2. `~/.local/share/jarvis-code/jarvis.sh`
3. `jarvis` through `/usr/bin/env`

It launches the runtime as:

```text
jarvis --mode rpc
```

with the selected project as its current directory. Runtime stdout is parsed as newline-delimited JSON. Stderr and process exits are emitted separately to the renderer diagnostics.

## Native trust boundary

- The renderer sends only versioned `HostCommand` messages through `window.webkit.messageHandlers.jarvisHost`.
- The native host rejects unsupported contract versions and malformed command payloads.
- `runtime.start` may target only the directory last selected through the native folder picker or restored security-scoped bookmark.
- Git review commands may target only the currently selected bookmarked repository root; Accept is renderer-only, while Revert requires native confirmation and refreshes the authoritative snapshot.
- Artifact commands use native-issued opaque IDs rather than renderer paths; each load/open/reveal revalidates the selected project, changed-file membership, and content fingerprint.
- Session HTML export uses a native save panel and sends the chosen destination to Jarvis; the renderer cannot supply filesystem paths.
- Session branch cloning is scoped to the selected project/thread and rehydrates the cloned runtime through native-owned RPC; the renderer supplies no filesystem path.
- Approval policy is native-owned and thread-scoped: Manual forwards every request, Auto approves only boolean confirmations, and Skip declines confirmations or cancels value requests; automatic decisions remain visible in the timeline.
- Model and effort mutations are native-proxied, selected-thread-only Jarvis RPC operations; catalog IDs and supported effort levels are validated natively, and success is acknowledged only after authoritative state refresh.
- Busy-thread prompts are native-proxied with Jarvis’s exact `steer` or `followUp` scheduling flag; both pending queues come only from selected-project/thread `queue_update` events and are never app-persisted.
- Worktree visibility is native Git output scoped to the selected project/thread; runtime ownership is native-proven and the renderer cannot create, delete, or switch worktrees.
- WKWebView navigation is restricted to bundled renderer files. External `https`, `http`, and `mailto` links are handed to macOS.
- The renderer has no direct filesystem or process API.

The contract is documented in [`docs/architecture.md`](docs/architecture.md).

## Repository layout

```text
src/
  app/                 React app shell, timeline, inspector, sidebar
  contracts/           Host command/event schemas and validators
  design-system/       Jarvis wrappers around Astryx primitives
  features/task/       Runtime/task state and reducer
  features/review/     Ephemeral fingerprint-scoped review state
  features/artifact/   Project/ID-scoped artifact preview state
  platform/            Native and preview bridge adapters
macos/
  Sources/JarvisCodeApp/
                       AppKit host, WKWebView bridge, runtime supervisor
  Verification/        Executable native contract probe
scripts/
  build-macos-app.sh
  verify-macos-bundle.sh
  verify-native-contracts.sh
```

## Current boundaries

- The native project library and thread metadata persist across launches; one selected thread owns the one supervised runtime process.
- Selecting a saved thread restores its Jarvis session and hydrates its prior message/tool timeline before prompting resumes.
- Confirm, select, input, and editor extension requests support durable per-thread Manual / Auto / Skip behavior. Auto never invents values; failed automatic response writes fall back to manual UI with a host error. Other extension UI notifications currently appear in diagnostics.
- Model and effort selectors reflect the selected live Jarvis session and its advertised capabilities. They do not create project/global defaults or duplicate provider settings in app storage.
- The busy composer chooses Steer next or Follow up and displays both authoritative queues separately; queue edits, persistence, and app-owned replay remain intentionally absent.
- Worktree inspection is read-only; creating, deleting, switching, locking, pruning, or assigning runtimes to worktrees remains out of scope.
- Native Git review supports repository-root changed files, unified/split text diffs, binary/truncation states, local Reviewed markers, and confirmed per-file Revert.
- Native Preview lists the same current non-deleted changed files by opaque ID; text and raster-image payloads are bounded, while PDF and unsupported files remain metadata-only with native Open/Reveal actions. HTML/SVG execution, unchanged-file browsing, artifact history, memory, and keyboard queue traversal remain pending.
- No simultaneous multi-thread runtimes, worktree lifecycle orchestration, project/global model defaults, updater, notarization, or Windows host yet. Windows planning targets WinUI 3 + WebView2, with build, MSIX, and signing verification restricted to Windows.

See [`docs/implementation-status.md`](docs/implementation-status.md) and [`ROADMAP.md`](ROADMAP.md) for the verified state and next milestones.
