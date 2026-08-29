---
project: jarvis-code-gui-astryx
updated: 2026-08-17T00:00:00+00:00
---
# JARVIS.md — jarvis-code-gui-astryx

## NOW — Current Active Task
- 2026-08-17 Status: product-plan consolidation is active. `docs/PRODUCT_MASTER_PLAN.md` is the canonical scope and rebuild authority. The current renderer reset is static/package verified but not accepted: Finder host/runtime proof, target-shell visual proof, and Settings/Worktree navigation evidence remain open.

## MAP — Project Map and Symbol Index
- Product authority: `docs/PRODUCT_MASTER_PLAN.md`; current architecture: `docs/CURRENT_ARCHITECTURE.md`; current evidence/status: `docs/CURRENT_IMPLEMENTATION_STATUS.md` and `docs/rebuild-evidence/`. The current renderer reset (`src/app/App.tsx`, `AppShell.tsx`, `Composer.tsx`, `TimelineView.tsx`) is a minimal vertical slice, not the final 2+1 shell.

## LAW — Learned Agent Warnings
LAW-012: Runtime branch cloning -> Clone requests must be serialized against new-session mutations, remain selected project/thread scoped, and only acknowledge success after the clone response and ordered state/messages/models rehydration begins -> Verify clone capability/App tests, Host Contract validator probe, capability matrix direct evidence, native contract probe, and Swift build.
LAW-013: Runtime session forking -> Fork requests must use native-selected project/thread scope and an opaque bounded entry ID, serialize against new-session/clone mutations, and only acknowledge after ordered state/messages/models rehydration begins -> Verify clone/fork contract tests, capability matrix direct evidence, `npm run macos:test`, and Swift build.
LAW-014: Fork-point hydration -> Fetch forkable messages only through the native-selected project/thread scope, reject malformed or oversized response entries, and attach opaque entry IDs only to hydrated user timeline items -> Verify `fork-messages-capability.test.ts`, reducer stale-scope tests, capability matrix direct evidence, `npm run macos:test`, and `npm run check`.
LAW-015: Runtime command catalogs -> Refresh commands only through the native-selected project/thread scope; reject oversized/malformed entries and normalize source metadata before renderer delivery; stale scoped events must not replace the selected catalog -> Verify `commands-capability.test.ts`, reducer stale-scope tests, capability matrix evidence, `npm run macos:test`, and `npm run check`.

## BAN — Forbidden Actions
BAN-001: Never execute renderer-composed shell commands or broad cleanup for Git review; because renderer paths and multi-file operations can escape the intended review decision or destroy unrelated work; verify `GitReviewService` uses direct `/usr/bin/git` arguments, selected native project authority, exact paths after `--`, and the unrelated-file revert probe.
BAN-002: Never let artifact commands supply filesystem paths or execute HTML/SVG/PDF inside WKWebView; because renderer authority or active content could escape the selected-project trust boundary; verify commands carry opaque artifact IDs, HTML/SVG render as escaped text, PDF stays metadata-only, and symlink/traversal native probes pass.

## HABIT — User and Project Preferences
- When polishing the main workspace, prefer /skill:interview to close layout ambiguities one decision at a time.
- When the user prefers minimal change, keep the current style and borrow Orca only where it improves hierarchy, density, or utility.
- When shaping timeline/composer/header UX, favor hybrid list/card presentation, single-input composer + chips, inspector-as-needed drawer behavior, thinner status-bar header with project/model chips, short micro-motion, and orange-only accents.
- When confirming visual direction, preserve the existing shell and change only the highest-signal surfaces first.

## WHY — Why History Yells (Decision Rationale)
macOS-first AppKit/WKWebView -> Reuses the existing native direction and keeps the first host/runtime slice small -> Windows host work proceeds separately after shared renderer/contract stabilizes.
Windows WinUI 3 + WebView2 host direction -> Better fits the user’s requested Windows-native shell and preserves React/Astryx UI through WebView2 plus Host Contract -> Requires new Windows-specific host/bridge/process/path/MSIX/signing work and cannot be truthfully validated on macOS.
Versioned Host Contract v7 with native-owned project/thread/artifact/settings IDs -> Keeps filesystem/bookmark/process/Git/artifact/settings authority native and prevents renderer-forged workspace relationships, paths, or unsupported runtime values -> Requires synchronized TypeScript/Swift schemas and later C# schemas for Windows.
Versioned `WorkspaceStore` in UserDefaults -> Persists small project/thread/session metadata and security-scoped bookmarks with legacy migration without creating a second database -> Windows must implement an equivalent path/access persistence model because security-scoped bookmarks are macOS-only.
Ordered Jarvis session bootstrap -> Prevents `get_state`/`get_messages` racing `switch_session` and hydrating the default session -> Adds an explicit asynchronous bootstrap phase before runtime ready.
Native `GitReviewService` rather than Jarvis-runtime review -> Makes status/diffs/reverts deterministic, selected-project constrained, and independently testable while Accept stays renderer-local -> Windows must reimplement this authority with Windows path, drive, UNC, symlink, and junction semantics.
Native `ArtifactPreviewService` derived from Git review state -> Provides deterministic current-output inspection without becoming a renderer-controlled file browser -> Windows must preserve opaque IDs and bounded payloads before Open/Reveal.
Native per-thread approval policy -> Prevents renderer races and keeps automatic decisions scoped, durable, and auditable; Auto only affirms yes/no while Skip uses safe negative/cancel defaults -> Tool-specific allowlists and automatic value invention remain excluded.
Native-proxied current-session model/effort settings -> Projects bounded authoritative Jarvis capability/state without duplicating provider auth or persistence in the app -> Settings require a live selected runtime and project/global defaults remain excluded.
Visibility-first dedicated `GitWorktreeService` -> Makes repository topology available without Jarvis and creates a clean future orchestration seam while runtime ownership remains native-proven -> Worktree actions and simultaneous per-thread runtimes are deferred.
Astryx behind `src/design-system/` -> Uses the requested UI system without spreading beta APIs through product code -> Wrapper maintenance is required on Astryx upgrades.
Bootstrap-owned bridge with development-only preview -> Preserves browser-only UI development while production cannot silently simulate runtime behavior -> Native integration must be exercised through packaged app/RPC probes.
Orca-style thread plus utility workspace tabs -> Improves task organization without adopting terminal/PTY/editor architecture -> Utility data remains Host Contract-backed and unlinked worktrees stay read-only.
Visible history separate from JLC model context -> Lets users review previous conversation while Jarvis controls bounded mode-aware memory and retrieval -> The renderer must never replay or synthesize context from the visible transcript.

## OMM — Oh My Mistake (Failure Retrospectives)
### OMM-001: Sequence session restoration
- Trigger: When changing Jarvis RPC startup, saved-thread restoration, or history hydration.
- Mistake: `switch_session`, `get_state`, and `get_messages` were initially written together; a real RPC probe showed state lookup can win the race and return the newly created default session.
- Rule: Never request state/history until the matching `switch_session` response succeeds.
- Required action: Model bootstrap phases explicitly and keep project/thread attribution captured at process launch.
- Verify: Run `npm run macos:test`, then an ordered live RPC `switch_session` -> `get_state` -> `get_messages` probe.

### OMM-002: Fingerprint full review state
- Trigger: When changing diff truncation, Reviewed-state identity, or Git snapshot parsing.
- Mistake: The initial file fingerprint hashed only bounded displayed content, so edits beyond the truncation limit could retain a stale Reviewed marker.
- Rule: Display limits must never become identity limits; fingerprint full working-tree/index identity plus status and displayed diff metadata.
- Required action: Keep Git object/index identity independent from bounded renderer payloads.
- Verify: Run `npm run macos:test`; the bounded untracked-file probe must change the fingerprint when only content beyond the display limit changes.

### OMM-003: Avoid duplicate exact labels across mirrored panes
- Trigger: When the main review surface and inspector show the same scoped entity.
- Mistake: Exact labels (`Review context`, `src/App.tsx`) appeared in both panes and broke the review snapshot test.
- Rule: Inspector mirrors must use distinct summary labels or omit repeated exact identifiers.
- Required action: Check for duplicated headings/paths before adding mirrored summaries.
- Verify: Run `npm test -- src/app/App.test.tsx` and `npm run check`.

### OMM-004: Isolate root tests from sibling worktrees
- Trigger: When running Vitest from the repository root while `.worktrees/` contains other branches.
- Mistake: Vitest's default glob collected sibling worktree tests, mixed multiple React installations, and produced hundreds of false failures.
- Rule: Test discovery must be rooted to the current checkout's `src/**/*.test.{ts,tsx}` and must never traverse `.worktrees/**`.
- Required action: Preserve the explicit `test.include` boundary in `vite.config.ts` when changing test configuration.
- Verify: Run `npm test` from the main worktree and confirm only the current 14 test files are collected.

### OMM-005: Synchronize native probe callback state
- Trigger: When a native verification probe captures mutable collections or flags from `RuntimeSupervisor` callbacks.
- Mistake: The dual-queue probe appended background callback events while the main thread read the same Swift array, causing an intermittent `Trace/BPT trap`.
- Rule: Never read or mutate callback-captured collections across threads without a lock or serial executor.
- Required action: Guard callback writes, polling reads, and final snapshots with the same synchronization primitive.
- Verify: Run `npm run macos:test` repeatedly; the synchronized dual-queue probe must pass without crashes.

## RAW — Raw Evidence Pointers
- 2026-07-24 files: src/app/App.tsx; commands: git status --short && git diff -- src/app/App.tsx src/styles.css | head -240, cd /Users/andrewkim/jarvis_workspace/jarvis-code-gui-astryx && npm run typecheck && npm test -- --run src/app/App.test.tsx && git diff --check && git diff -- src/app/App.tsx | head -120

## Design Brief
- Palette: low-saturation graphite/charcoal surfaces with Jarvis orange as the only strong accent; keep state colors muted and sparse.
- Typography: system sans for UI, slightly denser headings, monospace only for IDs/paths/commands/runtime metadata.
- Layout: 248px collapsible left sidebar, 3-pane desktop shell, centered conversation timeline, 320-400px right inspector, sticky composer dock, utility tabs for review/artifacts/worktrees/settings.
- Motion: 120-180ms transform/opacity transitions only; reduced-motion removes motion; keep hover/active feedback subtle and immediate.
- UX conventions: project scope always visible; timeline-first flow; contextual inspector and utility tabs stay one click away; no terminal/editor chrome.
- Avoid: generic IDE clone, glossy glass, large gradients, heavy shadows, redundant labels, fake approvals/diffs, renderer-owned credentials/memory.
- Accessibility: WCAG AA contrast, visible focus, 200% zoom, semantic status announcements, no color-only state.
- Platform: AppKit/WKWebView first on macOS; shared React renderer; versioned Host Contract boundaries remain native-owned.
- Sources: astryx.design, github.com; recon degraded: search unavailable
