# Implementation Status (legacy reference)

> **Reference snapshot, not current authority.** This status inventory was
> verified on 2026-07-22. Use [`CURRENT_IMPLEMENTATION_STATUS.md`](CURRENT_IMPLEMENTATION_STATUS.md)
> for the current source and verification state.

Verified against the repository implementation on 2026-07-22.

## Implemented

### Session stats capability

- Host Contract v9 `runtime.stats.refresh` command with project/thread scope validation
- Native `get_session_stats` RPC request handling and bounded `runtime.stats` event validation
- Session stats contract tests covering valid payloads and malformed counter/token/context data
- Renderer Inspector displays scoped token, cost, message, tool, context, and relative refresh-time metrics with a native refresh action
- Capability matrix records a direct native mapping with runtime evidence

### Renderer

- React 19 + TypeScript + Vite application
- Astryx theme and primitives consumed through `src/design-system/`
- Session stats Inspector with scoped metrics and native refresh control
- Jarvis-specific semantic tokens and dark neutral visual system
- persistent project library and thread navigation, task timeline, sticky composer, and contextual inspector
- assistant text streaming
- tool running/completed/failed status rows with expandable arguments and results
- confirm, select, input, and editor extension request UI
- compact per-thread Manual / Auto / Skip policy control with snapshot restoration and automatic-decision audit entries
- current-thread model and supported-effort selectors with provider disambiguation, cycle-next-model control, pending-state locking, stale-event rejection, and last-good snapshot rollback
- busy composer Steer next / Follow up selection with separate selected-thread authoritative queues, Follow up compatibility default, Stop preservation, and native steering-mode selection
- read-only Worktrees inspector with selected path, branch/commit, lock/prune state, and native-proven active-runtime attribution
- runtime status, stderr, exit, and protocol diagnostics
- contextual native Git review mode with changed-file queue, unified/split structured text diffs, binary/truncation states, refresh, and local fingerprint-scoped Reviewed state
- project-scoped Preview mode with artifact queue, escaped bounded text, bounded raster-image data URLs, metadata-only PDF/unsupported states, and native Open/Reveal actions
- keyboard-accessible project/thread/review/artifact rows, labeled icon controls, visible focus styling, and reduced-motion CSS
- saved-thread selection with visible unavailable-project and failed-thread states
- preview bridge for browser-only renderer development

### Native macOS host

- AppKit application and programmatic main window
- bundled WKWebView renderer
- versioned JavaScript/native bridge
- native directory picker
- versioned project/thread workspace storage with legacy bookmark migration
- security-scoped bookmark storage, availability checks, rename/remove/reveal actions, and restoration
- selected-project and selected-thread authorization for runtime launch
- selected-project-only native Git status/diff snapshots with bounded output, structured hunks, and full-state fingerprints
- native artifact catalog derived from that same Git snapshot, with opaque full-content IDs, freshness checks, bounded reads, symlink rejection, and selected-project-only Open/Reveal
- AppKit-confirmed exact-path Revert for tracked, staged-added, and untracked files; Accept remains renderer-only and never mutates Git
- external-link handoff and bundled-file navigation restriction
- supervised Jarvis RPC subprocess
- Jarvis session switch, state/message/model-catalog hydration, immediate/steer/follow-up prompt scheduling, abort, session-name, and extension-response writes
- selected-project/thread-scoped read-only Git worktree discovery with stale-result rejection
- selected-project/thread native model and effort mutation proxy with exact catalog validation, supported-level enforcement, serialized writes, authoritative post-mutation refresh, command-correlated errors, and cycle-thinking-level support
- native thread-scoped approval enforcement: Manual forwarding, confirm-only Auto approval, safe Skip decline/cancel, duplicate suppression, and write-failure fallback
- thread session identity, title, task status, and interrupted-run recovery persisted across app launches
- selected-project/thread structured runtime-log export with sensitive detail and payload redaction
- scoped session stats refresh and validated runtime stats events
- scoped last assistant text refresh and validated runtime last-assistant-text events
- selected-session HTML export through a native save panel and opaque runtime RPC path result
- selected-session runtime branch cloning through scoped native RPC and ordered session rehydration
- incremental stdout frame decoding
- separate stderr and process-exit events
- app-termination cleanup

### Quality and packaging

- reducer, dual runtime queue, busy delivery, runtime-settings, review/artifact/worktree component, validator, bridge, session hydration, thread isolation, cycle-model, cycle-thinking-level, steering-mode coverage, and application interaction tests
- native command, persistence recreation/migration, runtime bootstrap/steer/follow-up/settings mutation, approval-policy matrix/fallback, Git review/artifact/worktree fixture, bounded-payload, stale-ID, symlink/path-traversal/fingerprint, line-decoder, and existence probes
- TypeScript check and ESLint
- production Vite build
- debug Swift build
- release `.app` assembly with architecture-independent Swift output discovery
- bundle, plist, signature, renderer-resource, and Mach-O verification

## Partially implemented

- Project and thread navigation is durable, but only the selected thread owns a runtime; read-only worktree topology does not add simultaneous runtimes or automatic process reconnection.
- Startup recovers interrupted thread metadata to an explicit idle/retry state; it does not relaunch a process without user action.
- The inspector now exposes Review, Preview, and Session modes; memory views and keyboard-first cross-file queue traversal are not implemented.
- Preview is limited to current changed non-deleted files. Runtime-derived provenance is represented by scoped opaque contract events with bounded renderer history; HTML/SVG are escaped source text only, never active content.
- Review Accept is ephemeral and fingerprint-scoped rather than durable across clean snapshots or app launches.
- Approval policy intentionally has no tool-specific allowlists or automatic value invention; Auto keeps select/input/editor manual, while Skip uses only negative/cancel defaults.
- Model and effort controls affect only the active Jarvis session; project/global defaults, provider authentication, and app-owned model persistence remain intentionally absent.
- Steering and follow-up order are runtime-owned and selected-thread-scoped; queue editing, app persistence, and app-owned replay remain intentionally absent.
- Worktree visibility is read-only; lifecycle actions and assigning a runtime to another worktree are not implemented.
- Packaging creates an ad-hoc signed local app; Developer ID signing, notarization, distribution media, and updates remain.

## Not implemented

- simultaneous multi-thread runtime supervision
- staging, patch application, hunk-level review, or durable review decisions
- persistent cross-launch provenance history and an optional separately isolated active HTML/SVG WebView (intentionally outside the safe M4 boundary)
- remaining direct CLI capability gaps outside the implemented `export_html`, `cycle_model`, `cycle_thinking_level`, `set_steering_mode`, and `get_commands` slices
- memory editor
- account/provider-auth and project/global model-default surfaces
- worker creation and worktree lifecycle orchestration
- notifications and scheduled tasks
- automatic runtime reconnection
- Windows host
- updater and release distribution pipeline

## Platform decision

macOS remains first because the existing AppKit/WKWebView shell made the first safe vertical slice materially smaller.

Windows is not planned on Electron. The Windows milestone now targets a WinUI 3 + C#/.NET native shell with WebView2 against the same versioned Host Contract. macOS can validate shared renderer/contract fixtures, but WinUI build, WebView2 runtime behavior, MSIX packaging, signing, and install checks require a Windows machine.

## Current release boundary

The repository is suitable for local development and an ad-hoc signed macOS test bundle. It is not yet a public production release.
