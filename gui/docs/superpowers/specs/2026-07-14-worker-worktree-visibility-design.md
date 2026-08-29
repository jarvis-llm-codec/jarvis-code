# Worker and Worktree Visibility Design

**Date:** 2026-07-14
**Status:** Historical capability design; scope and execution are governed by [`docs/PRODUCT_MASTER_PLAN.md`](../../PRODUCT_MASTER_PLAN.md)

> This document preserves read-only worktree visibility rationale. It does not approve worktree mutation, simultaneous runtimes, or independent worker chat.

## Goal

Make Git worktree topology and the selected Jarvis runtime's execution ownership visible inside the macOS app without adding multi-runtime launch or worktree mutation. The feature must remain useful when Jarvis is stopped, preserve native filesystem authority, and establish a stable read-only seam for later orchestration.

## Scope decision

This is a visibility-first slice:

- discover worktrees belonging to the selected authorized Git repository;
- show branch, commit, path, and maintenance state;
- identify the worktree that owns the selected Jarvis runtime;
- associate that runtime with the selected thread only when native launch state proves the relationship;
- keep all worktree and worker actions read-only.

The slice does not create, remove, prune, lock, unlock, switch, open, or reveal worktrees. It does not launch another Jarvis process or infer workers from filesystem activity.

## Considered approaches

### 1. Dedicated native `GitWorktreeService` — selected

A focused service runs and parses Git worktree discovery independently of review and runtime supervision. This keeps repository topology, file review, and process lifecycle as separate modules while giving future multi-runtime orchestration a reusable discovery boundary.

### 2. Extend `GitReviewService`

This would reuse existing Git execution code but mix changed-file review with repository execution topology. The module would become harder to evolve when ownership, lifecycle, and concurrent runtimes arrive.

### 3. Ask the Jarvis runtime to discover worktrees

This would reduce native code but make visibility unavailable whenever Jarvis is stopped or unhealthy. It would also weaken deterministic parsing and selected-project authority.

## Architecture

### Host Contract v8

Add one renderer command:

```ts
{
  contractVersion: 8;
  type: "orchestration.refresh";
  projectId: string;
  threadId: string;
}
```

Add one native event:

```ts
{
  contractVersion: 8;
  type: "orchestration.snapshot";
  projectId: string;
  threadId: string;
  generatedAt: number;
  worktrees: WorktreeSummary[];
}
```

`WorktreeSummary` contains only bounded, renderer-safe fields:

```ts
{
  id: string;
  path: string;
  displayName: string;
  head: string;
  branch: string | null;
  isDetached: boolean;
  isBare: boolean;
  isCurrentProject: boolean;
  runtimeOwnership: "selected" | "none";
  runtimeThreadId: string | null;
  lockedReason: string | null;
  prunableReason: string | null;
}
```

The renderer never submits a worktree path. `projectId` and `threadId` must match the native-selected scope. `id` is an opaque snapshot identity derived natively from canonical worktree identity and is not an authorization token for later mutation.

### Native discovery

Create `GitWorktreeService.swift` with two deep interfaces:

1. discover worktrees for a native-resolved project URL;
2. parse bounded `git worktree list --porcelain` output into validated records.

The service invokes `/usr/bin/git` directly with an argument array and no shell. `NativeHostController` resolves `projectId`, confirms it is still the selected available project, then calls the service. Discovery must work when `RuntimeSupervisor` is stopped.

Output limits apply before parsing: cap total bytes, record count, path length, reason length, and display string length. Reject malformed records rather than partially trusting them. Preserve Git's explicit `bare`, `detached`, `locked`, and `prunable` markers.

### Runtime ownership projection

`RuntimeSupervisor` remains the sole source of runtime launch ownership. It exposes a read-only snapshot containing the canonical launch URL and thread ID only while the current process generation owns them.

`NativeHostController` marks exactly one record `runtimeOwnership: "selected"` when:

- the runtime is running or in a native-known lifecycle state;
- its canonical launch URL equals the canonical worktree URL;
- its thread ID belongs to the selected project/thread scope.

Every other record is `none`. The app does not claim that a worktree has a worker based on lock files, branch names, process scans, or Git metadata.

### Renderer state

Create `src/features/orchestration/orchestration-state.ts` with a reducer that owns:

- selected project/thread scope;
- `idle | loading | ready | error` status;
- the current bounded snapshot;
- a renderer-safe command error.

On project or thread selection change, the reducer immediately clears incompatible ownership. It accepts a snapshot only when project and thread scope still match the current selection. A late response from another project or thread cannot repopulate the panel.

### Inspector UX

Add a fourth inspector mode: **Worktrees**.

The panel uses the existing Astryx-backed design system and shows:

- selected project worktree first;
- branch or `Detached HEAD` as the primary label;
- shortened commit and a bounded display path;
- `Active runtime` plus selected thread label only for native-proven ownership;
- restrained badges for Locked and Prunable states;
- explicit loading, empty, unavailable, and error states;
- a Refresh action that is disabled while a request is pending or the project is unavailable.

The list is semantic and keyboard-readable. Status is not color-only, the current runtime relationship is announced as text, and refresh failures use an `aria-live` status region. No row is clickable in this slice because there is no safe row action.

## Data flow

1. The user opens Worktrees or presses Refresh.
2. React sends `orchestration.refresh` with the selected native project and thread IDs.
3. `NativeHostController` revalidates selected project/thread scope and resolves the authorized URL.
4. `GitWorktreeService` executes bounded Git discovery and parses the snapshot.
5. The controller combines discovery with the current `RuntimeSupervisor` ownership snapshot.
6. Native emits `orchestration.snapshot` attributed to the selected project and thread.
7. The renderer reducer accepts only matching current scope and renders the read-only list.

Opening the tab performs one refresh. There is no polling in this slice. Runtime start/stop events may trigger a renderer-side refresh only when Worktrees is open; native remains authoritative.

## Failure handling

- Unavailable or stale project/thread IDs are rejected before Git execution.
- Non-Git projects produce a fixed `orchestration-not-repository` error.
- Missing Git or nonzero Git exit produces a fixed renderer-safe error; raw stderr is diagnostics-only and bounded.
- Oversized or malformed output produces `orchestration-invalid-output` and no partial snapshot.
- A worktree disappearing between discovery and render is represented only until the next refresh; no action can target it.
- Runtime ownership is omitted if canonicalization fails or scope is ambiguous.
- One pending refresh per selected scope is allowed in the renderer; stale native events remain harmless through reducer gating.

## Security and trust boundaries

- Native project IDs remain the only renderer authority.
- Renderer-provided paths, branches, commits, and worktree IDs are never accepted.
- Git uses direct executable arguments; no shell command composition is permitted.
- Discovery may report sibling worktrees outside the selected directory because they belong to the same Git common directory, but those paths grant no bookmark, open, reveal, runtime, or mutation authority.
- Symlink/canonical URL comparison is native-only and fail-closed for runtime ownership.
- Payload fields and error text are bounded before crossing the WebKit bridge.

## Testing

### TypeScript

- Host Contract v8 accepts the exact refresh command and snapshot schema.
- Validators reject unknown keys, invalid hashes, unbounded strings, invalid ownership combinations, and malformed locked/prunable data.
- Reducer clears state on scope changes and ignores stale project/thread events.
- Worktrees panel covers loading, empty, ready, runtime-owned, detached, locked, prunable, unavailable, and error states.
- Accessibility tests verify semantic list structure, textual status, disabled refresh behavior, and live error announcements.

### Swift/native probe

- Parse normal, multiple, bare, detached, locked, prunable, and newline-delimited fixture output.
- Reject missing required fields, duplicate fields, invalid HEAD values, oversized output, excessive records, and overlong strings.
- Verify direct Git arguments and selected-project scope.
- Verify sibling worktrees are visible but do not gain action authority.
- Verify runtime ownership requires canonical URL and selected thread equality.
- Verify stopped, stale-generation, and mismatched runtimes yield no ownership.
- Verify raw Git stderr is not exposed in renderer events.

### Full verification

Run:

```bash
npm run check
npm run macos:package
npm run macos:verify-bundle
codesign --verify --deep --strict "artifacts/Jarvis Code.app"
git diff --check
```

## Success criteria

The selected repository's worktrees are visible in the inspector even when Jarvis is stopped. Exactly one worktree can show the selected runtime owner, and only when native launch state proves it. No renderer message can enumerate an unrelated repository, grant authority to a sibling path, or mutate worktree state. All focused and full verification commands pass.

## Deferred work

- simultaneous per-thread runtime supervision;
- worker creation, cancellation, messaging, and result aggregation;
- worktree create/remove/prune/lock/unlock/switch operations;
- assigning a thread to another worktree;
- polling, filesystem watching, and background notifications;
- follow-up request queues, checkpoints, recovery, and structured log export.
