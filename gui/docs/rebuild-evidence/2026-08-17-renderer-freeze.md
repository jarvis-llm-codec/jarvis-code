# Renderer Rebuild Evidence Freeze — 2026-08-17

## Purpose

This record freezes the observable legacy renderer before the approved bounded
greenfield renderer rebuild. It is a recovery and behavior reference, not a
claim that the legacy UI is a supported long-term architecture.

## Scope and approval

- Repository: `/Users/andrewkim/jarvis_workspace/jarvis-code-gui-astryx`
- Branch at freeze: `main`
- HEAD observed at freeze: `8029a89`
- User authorization: proceed with the reviewed plan, preserve runtime/native
  boundaries, and rebuild the renderer after behavior evidence is captured.
- Renderer implementation allowed to be replaced: `src/app/App.tsx`, the
  legacy panel composition and DOM-only panel files under `src/app/`, and
  `src/styles.css`.
- Preserved boundaries: `src/contracts/`, `src/platform/`, `src/features/`,
  `src/design-system/`, Swift native host sources, packaging scripts, and user
  project data.

## Recovery copy

Before replacing the dirty renderer files, an exact file copy was created at:

`/private/tmp/jarvis-rebuild-backup-20260817/`

The copy includes the current `src/app/` files, `src/styles.css`, `src/main.tsx`,
the current design-system sources and tokens, and the current host-contract and
validator files. This is a local recovery copy; it is not a new source of truth
and is not part of the product artifact.

## Baseline artifact evidence

Before cleanup, the generated artifact paths were checked and then removed
within the approved generated-artifact scope:

- `artifacts/Jarvis Code.app`
- `artifacts/release/`
- `dist/`
- `macos/.build/`
- `macos/Sources/JarvisCodeApp/Resources/renderer/index.html`

The old `.app` passed `codesign --verify --deep --strict`, and opening it
started the native executable `JarvisCodeDesktop`. The Finder-visible UI was
not accepted as healthy: the integrated browser capture below shows the
renderer layout repeating and text controls concatenating. A runtime launcher
and its child coding-agent process were observed after the app check and were
left untouched because ownership could not be established safely.

## Behavior inventory to preserve

The first rebuilt vertical slice must preserve these observable behaviors at
the contract boundary:

1. Host subscription and initial `workspace.snapshot` hydration.
2. Project choose/select and thread create/select.
3. Runtime start, stop, abort, and prompt submission.
4. Runtime status, assistant streaming deltas, assistant completion, tool
   start/end, stderr, host errors, and runtime exit.
5. Confirm-style extension approval with an explicit resolved state.
6. Timeline rendering for user, assistant, tool, approval, and error items.
7. Empty, loading, unavailable, and recoverable-error states.

The following are deliberately not part of the first slice and must not be
represented by fake controls: attachments, deep settings, review/artifact/
worktree panels, and runtime maintenance commands such as compact or bash.
Those remain follow-up work only if the preserved contract and vertical slice
are stable.

## State inventory

The rebuilt shell should continue to use the existing `taskReducer` state
boundary rather than introducing a second event parser. The retained state
includes host readiness, projects, threads, current project/thread, runtime
status and retry information, timeline items, diagnostics, active assistant
state, and the runtime command queue.

## Visual evidence

At `http://127.0.0.1:5173/`, a Pencil integrated-browser capture of `#root` was
taken before the renderer replacement. It showed:

- the complete app shell repeated in a four-tile pattern;
- header labels concatenated without layout separation;
- the workspace rail labels `Review`, `Artifacts`, and `Worktrees` running
  together;
- project/thread status controls and lower navigation compressed into the
  same narrow columns;
- an empty workspace without a coherent composer boundary.

This capture is the visual baseline for regression comparison. The screenshot
was inspected in the Codex/Pencil session and is intentionally not copied into
the product repository.

## Rebuild decision

The evidence supports replacing the renderer composition and DOM/CSS surface,
while keeping the contracts, reducer, native host, persistence, and platform
adapters. The new renderer must establish one explicit shell grid, one
timeline ownership path, one composer ownership path, and responsive rules
with no implicit legacy selectors.

## Verification gap at freeze

The old `.app` launch and contract checks are baseline evidence only. They do
not establish that the old UI is usable, that the runtime launcher is owned by
this app, or that the new renderer is complete. Fresh typecheck, tests, build,
packaging, bundle verification, and visual inspection are required after the
rebuild.
