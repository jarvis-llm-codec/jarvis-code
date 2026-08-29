# Embedded Worker Workspaces — Requirements Specification

**Status:** **Deferred separate program; not part of the current rebuild**
**Date:** 2026-07-15
**Project:** Jarvis Code Native App
**Decision method:** Ouroboros ambiguity-reduction interview

> The worker/sidecar requirements remain valuable future product input, but they are explicitly outside the macOS core rebuild. Do not add worker lifecycle, simultaneous runtimes, worktree mutation, or worker chat to the current renderer without a separately approved contract and phase plan. See [`docs/PRODUCT_MASTER_PLAN.md`](../../../PRODUCT_MASTER_PLAN.md).

## 1. Goal

Let users create, monitor, and continue Jarvis workers entirely inside the Native App. Each worker is represented as an Orca-style `feature/<slug>` workspace under its project and opens an independent, real-time chat timeline backed by an actual Git worktree and branch.

## 2. User outcome

A user can:

1. Open a project and see `main · primary`, active `feature/<slug>` workers, and History in the project sidebar.
2. Let Jarvis create a worker automatically or create one manually in the Native App.
3. Select a worker workspace and observe its conversation, progress, tool calls, results, and status in real time.
4. Send additional instructions without interrupting the current turn; messages enter a visible follow-up queue.
5. Notice workers requiring attention even while viewing another workspace.
6. Reopen completed or failed worker transcripts from History and explicitly resume them.

No external terminal or TUI is required for the default workflow.

## 3. Confirmed decisions

### 3.1 Workspace model

- The project sidebar uses an Orca-style vertical workspace list.
- `main` is the primary workspace.
- Every worker workspace has an actual `feature/<slug>` Git branch and worktree.
- Selecting a workspace replaces the center timeline with that workspace's independent conversation.
- This is not a small nested panel inside a parent message.

### 3.2 Creation

- Jarvis worker calls automatically create embedded worker workspaces while the Native App owns the active project session.
- Users may also create workers manually inside the Native App.
- Both paths use the same sidecar coordinator and lifecycle.
- Branch/worktree slug collisions are resolved with a deterministic numeric suffix. The successfully created branch and worktree are authoritative.

### 3.3 Timeline contents

The worker timeline displays:

- user and worker messages;
- streaming assistant content;
- progress and lifecycle state;
- tool invocation start/update/end;
- tool result summaries;
- approvals, questions, and recoverable errors.

Tool inputs and outputs are collapsed by default. Bounded, redacted summaries remain visible without expansion.

### 3.4 Interaction

- Users can send messages directly from a worker workspace.
- While a worker turn is active, messages enter a durable FIFO follow-up queue.
- The UI shows queue order and pending/sent state.
- Stop requires confirmation and never deletes the branch or worktree.

### 3.5 Hierarchy

- Version 1 visualizes one sidebar level: project to worker.
- A worker-created sub-worker appears as an attributable event in the parent worker timeline rather than another recursive sidebar tree.

### 3.6 Completion and History

- Completed and failed workers automatically move from Active to History.
- Moving to History changes UI organization only; the Git branch and worktree remain intact.
- History transcripts remain readable.
- Sending a new message from History requires explicit Resume confirmation and moves the worker back to Active.

### 3.7 Attention

When a non-selected worker needs approval, asks a question, or fails:

- its sidebar entry shows a non-color-only attention badge; and
- the main timeline receives an attributable notification.

Activating either navigates directly to the worker and relevant event.

## 4. Architecture

```text
Shared React/Astryx renderer
  ↕ typed, versioned Host Contract
AppKit / WinUI native WorkerAdapter
  ↕ authenticated localhost API + ordered event stream
JARVIS sidecar WorkerCoordinator
  ├─ Git worktree and feature/<slug> branch
  ├─ headless worker process/session
  ├─ normalized chat/tool/status events
  └─ durable follow-up queue and history metadata
```

### 4.1 Ownership boundaries

**Renderer owns:**

- presentation and navigation;
- ephemeral selection and expansion state;
- reducer projections of native-authoritative snapshots/events.

**Native host owns:**

- authenticated sidecar connection;
- adapter lifecycle and reconnect policy;
- Host Contract scope validation;
- platform notifications, if added later.

**Sidecar WorkerCoordinator owns:**

- actual worker and worktree creation;
- worker process/session lifecycle;
- normalized ordered events;
- follow-up queue durability;
- active/history lifecycle metadata;
- concurrency enforcement.

**Jarvis CLI/RPC owns its existing behavior unchanged.** The CLI protocol and session format are not extended for this feature.

### 4.2 Existing seams and confirmed gaps

Existing sidecar code already provides useful primitives:

- `POST /spawn` — visible worker-window creation;
- `GET /directives/windows` — known worker windows;
- `POST /directives` — worker-directed messages;
- `GET /job/{job_id}` — job history;
- pair-ID request authentication.

Relevant installed files at design time:

- `sidecar/jarvis_sidecar/app.py`
- `sidecar/jarvis_sidecar/spawn.py`
- `sidecar/jarvis_sidecar/directives.py`
- `sidecar/jarvis_sidecar/pairing.py`

The existing API does not provide a worktree-aware headless worker creation path or one normalized, resumable, per-worker chat/tool event stream for the Native App. The approved implementation may extend the sidecar API but must not change Jarvis CLI/RPC behavior.

### 4.3 Sidecar API capabilities

Exact route names are implementation details, but the adapter boundary must support:

- create an embedded worker for a validated registered project;
- list/snapshot all active and historical workers for a project;
- subscribe to ordered worker events from a supplied cursor;
- enqueue a follow-up message idempotently;
- stop, resume, and acknowledge attention;
- report coordinator availability and compatibility version.

All mutating requests require an idempotency key and authenticated pair identity. Filesystem paths from the renderer are forbidden.

### 4.4 Host Contract capabilities

The next Host Contract version must add typed commands equivalent to:

- refresh worker snapshot;
- create worker;
- select worker workspace;
- enqueue follow-up;
- stop worker;
- resume worker;
- acknowledge attention.

It must add typed events equivalent to:

- worker snapshot;
- worker event batch;
- worker command failure;
- coordinator connection state.

Every worker command/event is scoped by opaque `projectId` and `workerId`. Native code resolves canonical project paths and rejects cross-project or stale requests.

## 5. State model

### 5.1 Worker lifecycle

```text
Queued → Starting → Running ↔ Waiting
                     ↓          ↓
                  Completed   Failed
                     ↘        ↙
                       History
                         ↓ Resume
                       Starting
```

Required visible states:

- `queued`
- `starting`
- `running`
- `waiting`
- `failed`
- `completed`
- `stopping`
- `stopped`

`waiting` includes approval, question, and queued follow-up boundaries; the reason must be explicit.

### 5.2 Event ordering and recovery

- Each worker event has `workerId`, `projectId`, stable event ID, and a monotonically increasing cursor.
- The renderer applies only events matching the selected project and known worker scope.
- Reconnect starts from an authoritative snapshot plus cursor, then resumes ordered events.
- Duplicate event IDs are ignored.
- Cursor gaps trigger a snapshot refresh rather than speculative rendering.
- Late events from stopped/replaced workers cannot mutate another workspace.

### 5.3 Concurrency

- Default concurrent worker limit: four running/starting workers per coordinator.
- Additional creation requests remain visibly queued.
- History entries do not consume concurrency slots.
- The coordinator, not the renderer, enforces the limit.

## 6. UX specification

### 6.1 Sidebar

Within each expanded project:

```text
main                         primary
feature/checkpoint-recovery  Running
feature/runtime-log-export   Waiting · 1
feature/renderer-polish      Starting

History (3)
  feature/old-task           Completed
```

Requirements:

- branch/workspace name is the primary label;
- status is represented by text/icon plus color, never color alone;
- active workspace uses a clear selection surface and `aria-current`;
- unread/attention counts have accessible labels;
- Active and History sections are keyboard navigable and collapsible;
- narrow layouts use the existing mobile sidebar overlay behavior.

### 6.2 Worker header

Show:

- project and `feature/<slug>` scope;
- lifecycle state and reason;
- model when available;
- worktree path in monospace metadata;
- Stop for active workers;
- Resume for historical workers.

Do not expose unsupported controls or imply merge/deploy state.

### 6.3 Timeline

- Reuse the existing Jarvis timeline visual language.
- Worker creation and completion are explicit system events.
- Tool rows show tool name, state, elapsed time, and bounded result summary.
- Expanded tool details preserve whitespace and redact sensitive values.
- Streaming updates use `aria-live="polite"` without announcing every token.
- Approval/question events remain unresolved and attributable until answered.

### 6.4 Composer and follow-up queue

- The sticky composer remains available in active worker workspaces.
- Submitting during an active turn enqueues rather than interrupts.
- Pending items can be reviewed and removed until dispatch begins.
- Failed enqueue retains the draft and offers Retry.
- Historical workers replace the active composer with a Resume affordance; resume confirmation restores the composer.

### 6.5 Main timeline notifications

A worker attention notification contains:

- workspace name;
- attention reason;
- elapsed time;
- action to open the worker.

It resolves when the underlying event is handled, not merely when the notification is viewed.

## 7. Security, privacy, and failure handling

- Renderer receives no sidecar credentials, raw filesystem authority, or process APIs.
- Native host validates sidecar origin, pair identity, protocol version, project scope, and payload bounds.
- Worktree creation accepts a project ID and normalized slug intent, not an arbitrary destination path.
- Tool payloads use the existing runtime-log redaction and bounded-output policy.
- Sidecar unavailable, authentication rejected, protocol incompatible, worktree creation failed, and worker crashed are distinct user-visible errors.
- No failure state renders fake progress, approvals, output, or worktree ownership.
- A crash preserves transcript, queue, branch, and worktree for recovery.
- Stop, archive/history movement, and resume never delete Git data.

## 8. Acceptance criteria

1. An automatic Jarvis worker call creates one `feature/<slug>` sidebar workspace without opening an external terminal.
2. Manual creation uses the same coordinator and appears immediately as Queued or Starting.
3. The workspace corresponds to an actual validated Git worktree and branch.
4. Selecting it opens an independent, real-time transcript with collapsible tool details.
5. Follow-up messages remain ordered, durable across renderer reload, and non-interrupting.
6. Four workers can run concurrently; a fifth is visibly queued.
7. Approval, question, and failure attention appears in both sidebar and main timeline and links to the correct event.
8. Completion moves only the UI entry to History; Git data remains.
9. Resume confirmation moves a historical worker back to Active and preserves prior transcript.
10. Reconnect resumes from snapshot/cursor without duplicate or cross-worker events.
11. Stale project/worker events are rejected.
12. Sidecar/auth/protocol failures produce actionable empty/error states rather than a blank timeline.
13. Keyboard navigation, focus visibility, semantic status announcements, 200% zoom, and reduced motion meet the project Design Brief.
14. Existing main-thread runtime, review, artifact, recovery, queue, and log-export behavior remains unchanged.

## 9. Verification strategy

### Automated

- sidecar coordinator unit tests: slugging, worktree validation, concurrency, idempotency, queue durability, cursor replay, crash recovery;
- Host Contract validator tests for every command/event and malformed/stale scope;
- native WorkerAdapter tests with a deterministic fake sidecar stream;
- renderer reducer tests for snapshot, ordering, duplicate suppression, cursor gaps, attention, History, and Resume;
- component tests for sidebar selection, badges, collapsible tool details, composer queue, keyboard behavior, and error states;
- integration tests for automatic/manual creation, live stream, follow-up order, completion, reconnect, and failure recovery.

### Platform verification

macOS completion requires:

- `npm run check`
- `npm run macos:package`
- `npm run macos:verify-bundle`
- strict `codesign --verify`
- `git diff --check`

Windows verification is reported separately:

- shared renderer/contract tests may run cross-platform;
- WinUI adapter tests require the Windows branch/environment;
- MSIX, WebView2 runtime, signing, and native end-to-end behavior must not be claimed without a real Windows run.

## 10. Non-goals

- changing Jarvis CLI/RPC commands or session format;
- automatic merge, rebase, cherry-pick, or conflict resolution;
- automatic branch or worktree deletion;
- recursive sidebar nesting for worker-created workers;
- exposing raw stdout/stderr as the default chat experience;
- mobile remote control;
- cloud relay or remote worker transport;
- replacing AppKit/WinUI or the shared React/Astryx renderer.

## 11. Delivery boundaries

Because this spans two repositories/protected surfaces, implementation should be staged behind a compatibility handshake:

1. Sidecar WorkerCoordinator and protocol with tests.
2. macOS WorkerAdapter and Host Contract projection.
3. Shared renderer state and Orca-style workspace UX.
4. End-to-end macOS integration and regression verification.
5. Windows WorkerAdapter integration and real Windows verification.

The Native App must degrade safely when connected to an older sidecar: show worker workspaces as unavailable and preserve all existing non-worker functionality.
