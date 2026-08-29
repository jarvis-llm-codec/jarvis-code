# Current Jarvis Code architecture

**Status:** current checkout with the from-scratch Jarvis shell (UI-0…UI-4); real
Finder/runtime acceptance remains open
**Reviewed:** 2026-08-28
**Canonical product decisions:** [`PRODUCT_MASTER_PLAN.md`](PRODUCT_MASTER_PLAN.md)
**Implementation evidence:** [`rebuild-evidence/2026-08-18-astryx-renderer-execution.md`](rebuild-evidence/2026-08-18-astryx-renderer-execution.md)

## Runtime topology

```text
AppKit application
├─ window and lifecycle ownership
├─ WKWebView renderer
├─ versioned script-message bridge
├─ WorkspaceStore
│  ├─ native project/thread IDs and persistence
│  └─ security-scoped project bookmarks
├─ RuntimeSupervisor
│  ├─ executable discovery and process ownership
│  ├─ ordered Jarvis session restore/hydration
│  └─ JSONL command/event transport
├─ GitReviewService
├─ ArtifactPreviewService
└─ Host Contract validation and command routing

React renderer
├─ main.tsx / JarvisTheme
├─ app/renderer/use-renderer-controller.ts
│  ├─ bridge subscription and host-event fan-out
│  ├─ task/settings/orchestration reducer ownership
│  └─ command error and scoped refresh actions
├─ app/App.tsx
│  ├─ presentation route and return-route state
│  └─ typed command intent composition (incl. model/effort mutations)
├─ app/JarvisWorkspace.tsx
│  ├─ workspace tab strip + hierarchical project/thread rail
│  ├─ Conversation timeline + ChatComposer
│  ├─ icon-tab inspector (Runtime / Worktree / Review / Source Control)
│  └─ full-width status bar
├─ design-system/ Astryx-neutral token adapter + Jarvis icon set + semantic tokens
└─ feature reducers/selectors
```

The production authority direction remains:

```text
React interaction
  → typed HostBridge command
  → NativeHostController adapter
  → focused native authority module
  → Jarvis CLI / filesystem / Git / AppKit
  → typed scoped event or command-correlated error
  → renderer controller and feature reducer
  → Astryx product surface
```

The renderer is never the authority for filesystem paths, bookmarks, process
ownership, project/thread relationships, Git mutation, artifacts, credentials,
or durable Jarvis context.

## Module and seam ownership

| Module | Current owner | Interface responsibility | Required locality |
|---|---|---|---|
| Host Contract | `src/contracts/`, matching Swift validators | Version, commands/events, identity, scope, limits, validation errors | Contract tests and native probes |
| HostBridge | `src/platform/` and native message handler | Transport, timeout, correlation, native/preview adapter distinction | Features do not call WebKit directly |
| Renderer controller | `src/app/renderer/use-renderer-controller.ts` | One subscription, reducer fan-out, scoped snapshots, command errors, prompt/extension dispatch | No filesystem, process, Git, or presentation markup |
| Route composition | `src/app/App.tsx` | Conversation/Settings/Worktree route, return context, typed command callbacks | Does not own reducer subscriptions |
| Product shell | `src/app/JarvisWorkspace.tsx` | Jarvis-owned shell/navigation/layout and route surface composition | No direct bridge/native access |
| Conversation | `JarvisWorkspace` + `src/features/task/` | Prompt gating, streaming timeline, tool activity, approvals, errors, stop/recovery | Runtime behavior stays in the reducer |
| Runtime settings | `src/features/runtime-settings/` + Settings surface | Scoped settings snapshots, loading/error transitions | No unsupported mutation controls |
| Worktree context | `src/features/orchestration/` + Worktree surface | Scoped orchestration snapshots and explicit unavailable state | No inferred tree or renderer identity |
| Design system | `src/design-system/` | Astryx-neutral token adapter, `--jc-*` tokens, Jarvis icon set, theme import order | Astryx churn remains behind the adapter |
| WorkspaceStore | native | Persistence, bookmarks, project/thread authority | Renderer receives opaque IDs and bounded snapshots |
| RuntimeSupervisor | native | Launcher, process identity, JSONL lifecycle, ordered bootstrap, stop/recovery | CLI failures remain native diagnostics |
| GitReviewService | native | Selected-repository status/diff/revert safety | No renderer-composed shell commands or paths |
| ArtifactPreviewService | native | Opaque artifact IDs, freshness, bounded non-executing preview | Artifact routes cannot become a file browser |

## Renderer layering rules

1. Astryx reset, base, and neutral theme load once through
   `src/design-system/astryx.css`.
2. Product components import Astryx primitives through `src/design-system/`;
   the Jarvis icon set and semantic tokens live in the same seam.
3. Product CSS is limited to shell geometry, responsive layout, content measure,
   and accessibility corrections. It does not recreate a second token system.
4. The uploaded sample informs only a future semantic-data/SVG/Canvas boundary.
   No graph, meter, spectrum, or runtime metric is fabricated in the current
   renderer.
5. Context panels are conditional. The default route is Conversation-first and
   project/thread scope is visible before prompting.
6. Settings and Worktree consume native-shaped snapshots; they never invent
   project, thread, worktree, path, or capability identity.

## Contract and lifecycle invariants

- Every command is versioned and correlated, and is scoped to native
  project/thread identity where applicable.
- Native selection is authoritative. A displayed path, title, or renderer state
  object cannot establish a project/worktree relationship.
- Runtime readiness requires executable discovery, process launch, ordered
  session switch, state lookup, and message hydration. Process creation alone is
  not readiness.
- Late events retain launch-time project/thread attribution and cannot replace
  the current selection.
- Invalid or stale events are rejected or surfaced as bounded diagnostics; they
  are not silently treated as successful state.
- Git review and artifact preview remain native, selected-project-scoped,
  bounded, and fail closed on traversal, stale identity, deleted entries, or
  symlinks outside policy.
- Preview runtime simulation is development-only. The packaged app does not
  silently fall back to it.

## Known architectural gaps

1. The controller seam is now explicit, but command intent callbacks and route
   state still live in `App.tsx`; further extraction should follow real behavior
   seams rather than split files mechanically.
2. Finder-environment runtime discovery and the full packaged host/runtime path
   remain unproven.
3. Native-window visual and accessibility evidence is still open beyond the
   preview DOM/screenshot checks.
4. The current UI intentionally exposes only the contract-backed Settings and
   Worktree slices; review, artifacts, Explorer/editor, attachments, Sources &
   Outputs, Worktree Chat, and provider/worker surfaces remain separate phases.
5. No real contract-backed visualization data source exists, so the optional
   SVG/Canvas seam remains a documented boundary rather than shipped code.
6. The Vite output has an approximately 573 kB minified chunk warning; code
   splitting is a performance follow-up.

## Architecture change rule

Before adding a feature, update the master plan or a linked capability record
with its interface, identity/scope, ordering, errors, limits, native adapter,
renderer adapter, and acceptance evidence. If a feature cannot be placed behind
the Host Contract and a focused renderer seam, keep it in the plan rather than
adding a visually convincing but non-functional control.
