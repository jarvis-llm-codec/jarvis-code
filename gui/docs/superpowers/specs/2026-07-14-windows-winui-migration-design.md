# Windows WinUI 3 Migration Design

## Decision

Replace the deferred Tauri 2 Windows proof with a Windows-native host built on **WinUI 3 + C#/.NET + WebView2**. Keep the existing React/Astryx renderer, versioned Host Contract v9, and Jarvis RPC runtime model. Do not introduce Electron and do not rewrite the full product UI in XAML.

This is not a literal macOS app migration. It is a platform-host implementation that reuses shared renderer and contract behavior while rebuilding OS-owned capabilities for Windows.

## Product architecture

```text
Shared React + Astryx renderer
        │
Host Contract v9
        │
┌───────┴────────┐
│                │
macOS AppKit     Windows WinUI 3
+ WKWebView      + WebView2
│                │
└───────┬────────┘
        │
Jarvis runtime: jarvis --mode rpc over stdio JSONL
```

The renderer remains the source for product layout, dark neutral visual language, timeline, inspector, composer, review/preview state, approval controls, and model/effort controls. The Windows host owns native windowing, folder picker, filesystem authorization, process lifecycle, WebView2 bridge, path policy, packaging, signing, and Windows-specific diagnostics.

Windows-ready semantics are explicit: `host.ready` must carry `platform: "windows"` and the shared validators must accept the event only at Host Contract v9. Native-owned IDs stay on the host side for projects, threads, worktrees, artifacts, and process authority; the renderer requests actions but does not mint or own them. Shared TypeScript validators prove message shape only: a renderer-provided `projectPath` is never proof of selection or containment, and the future C# host must independently canonicalize and authorize it against native-selected state before any filesystem or process side effect.

## What carries over from macOS

- React 19 + TypeScript + Astryx renderer under `src/`.
- Renderer-side Host Contract types and validators in `src/contracts/`.
- State reducers and UI components that consume host events.
- Jarvis runtime protocol: `jarvis --mode rpc` JSONL commands/events over stdio.
- Trust boundary principle: renderer never owns filesystem, process, credentials, memory, or Git mutation authority.
- Design brief: restrained dark product UI, native titlebar, contextual inspector, keyboard-first controls, no Electron-like bulk.

## What must be new on Windows

- WinUI 3 shell and window lifecycle.
- WebView2 initialization, packaged/bundled renderer loading, and navigation policy.
- C# bridge for WebView2 `PostWebMessageAsJson` / `CoreWebView2.WebMessageReceived` mapped to Host Contract commands/events.
- Windows project picker and durable project access model.
- Windows path canonicalization, drive/UNC handling, symlink/junction containment, and `.git` boundary checks.
- Jarvis runtime discovery, child process tree shutdown, stdout JSONL decoding, stderr forwarding, and process identity guards.
- Git review/artifact services using Windows-safe process invocation and path rules.
- MSIX packaging, WebView2 runtime policy, code signing, and update strategy.

## Technology constraints

- WinUI 3 requires a Windows build machine with Windows App SDK, .NET SDK, and WebView2 runtime/developer components. macOS cannot compile or launch the WinUI host.
- WebView2 can load packaged static renderer assets, but production navigation must stay restricted to bundled content and approved external handoff.
- MSIX signing and installation behavior require Windows certificate tooling. macOS can prepare docs and fixtures, but cannot prove package installation or signature trust.
- Process tree termination differs from macOS. Windows must use Job Objects or equivalent child-process cleanup rather than POSIX signals.
- Security-scoped bookmarks do not exist on Windows. The Windows host must use canonical persisted project paths plus availability checks and user re-selection flows.
- UNC paths, case-insensitive filesystems, junctions, and long paths must be explicitly tested on Windows.

## Migration phases

### Phase W0 — Repo alignment on macOS

- Replace Tauri-specific plan language with WinUI 3 direction.
- Preserve the shared renderer and Host Contract unchanged unless a platform-neutral capability is required.
- Add cross-platform contract fixtures for Windows-shaped paths/events that are validated by macOS CI.
- Document Windows-only checks that must not be claimed from macOS.

### Phase W1 — Windows host scaffold

- Create `windows/JarvisCode.WindowsHost.sln` and a WinUI 3 C# app project.
- Add a WebView2 host page/window that loads the existing production renderer from packaged assets.
- Emit `host.ready` with `platform: "windows"` and `contractVersion: 9`.
- Reject unsupported contract versions and malformed payloads before any side effects.

### Phase W2 — Workspace and runtime lifecycle

- Implement project selection and persisted project/thread metadata for Windows.
- Implement runtime discovery and supervised `jarvis --mode rpc` launch from the selected project directory.
- Port session restore, state/message hydration, prompt, abort, stderr, exit, and late-event attribution behavior.
- Use Windows process cleanup that terminates child processes reliably.

### Phase W3 — Native services parity

- Port approval policy enforcement and model/effort mutation proxy.
- Port Git review snapshots and exact-path revert with Windows path validation.
- Port artifact catalog and bounded preview/open/reveal behavior with opaque IDs.
- Keep renderer APIs stable so UI parity is validated by shared fixtures and existing reducer/component tests.

### Phase W4 — Packaging and release validation

- Build Release with .NET/Windows App SDK.
- Verify WebView2 runtime deployment mode.
- Package MSIX.
- Sign with a trusted certificate.
- Install and launch on a clean Windows machine.
- Run runtime, project, review, preview, approval, model/effort, and long-running process probes.

## Test strategy

### macOS-verifiable now

- `npm run test -- src/contracts/windows-contract-fixtures.test.ts` validates Windows-shaped Host Contract fixtures with the shared renderer validator.
- `npm run check` keeps existing renderer, TypeScript, lint, production build, native macOS probes, and Swift build green.
- `docs/windows/host-contract-v9-fixtures.json` pins the intended WinUI/WebView2 bridge shape without adding unverified host code.

### Windows-only later

The following checks require a Windows machine and must not be reported as passed from macOS:

```powershell
dotnet build windows/JarvisCode.WindowsHost.sln -c Release
windows/scripts/Verify-WebView2Runtime.ps1
windows/scripts/Verify-JarvisRuntime.ps1
windows/scripts/Package-MSIX.ps1 -Configuration Release
windows/scripts/Verify-MSIXSignature.ps1
```

## Risks and mitigations

- **Risk: two native hosts drift.** Mitigation: keep contract fixtures, validators, and renderer state shared; add platform conformance probes for every contract version.
- **Risk: Windows path traversal through drive, UNC, symlink, or junction semantics.** Mitigation: before enabling runtime/review/artifact/revert actions, require C# conformance tests for native-selected project membership, drive-letter case normalization, UNC rejection or explicit allowlisting, `..` traversal, junction/symlink escape, and long-path containment.
- **Risk: packaged renderer differs from dev server behavior.** Mitigation: WebView2 production loads only bundled assets; dev simulation remains renderer-only and visibly non-production.
- **Risk: process cleanup leaves Jarvis children running.** Mitigation: require Windows Job Object cleanup probe before runtime parity is marked done.
- **Risk: signing/MSIX are deferred too long.** Mitigation: make packaging verification a first-class Phase W4 gate, not a polish task.

## Reality check

The request is feasible if treated as platform-host development, not automatic migration. macOS completion can provide a stable renderer, Host Contract, and behavior reference. Windows still requires new host code, Windows SDK tooling, WebView2 integration, Windows process/path/security work, MSIX packaging, and actual Windows-machine validation.

macOS can verify the contract fixture, docs, and checklists, but it cannot validate WinUI build success, WebView2 runtime availability, MSIX installation/signing, or Windows-only path semantics such as UNC availability and junction containment.
