# Follow-up Request Queue Design

**Date:** 2026-07-14
**Status:** Historical capability design; scope and execution are governed by [`docs/PRODUCT_MASTER_PLAN.md`](../../PRODUCT_MASTER_PLAN.md)

> This document preserves the steering/follow-up queue rationale. It is not an independent product roadmap; queue authority remains in Jarvis/native runtime boundaries.

## Goal

Let the user submit follow-up requests while the selected Jarvis thread is working, show the authoritative pending order, and preserve the existing native runtime, project, and thread trust boundaries.

## Scope decision

This slice adds runtime-native queued follow-ups:

- a prompt submitted while the selected runtime is `ready` starts immediately;
- a prompt submitted while it is `busy` is queued with Jarvis RPC `streamingBehavior: "followUp"`;
- Jarvis remains the scheduling authority and emits `queue_update` events as items enter and leave the queue;
- the composer stays writable while busy, shows an **Add a follow-up…** affordance, and renders the current pending order;
- Stop uses the existing Jarvis `abort` behavior, which clears both the active run and queued follow-ups.

The slice does not add steering messages, queue persistence across process restarts, drag-to-reorder, per-item cancellation, editing, simultaneous runtimes, or app-owned replay. Jarvis RPC does not expose stable queue-item IDs, so text is display state rather than mutation authority.

## Considered approaches

### 1. Jarvis-native follow-up queue — selected

`RuntimeSupervisor` adds `streamingBehavior: "followUp"` only when its native lifecycle state is `busy`. Jarvis validates and schedules the request, emits `queue_update`, removes an item immediately before its user turn starts, and clears the queue on abort. This avoids duplicating runtime scheduling and remains compatible with slash-command and prompt-template preflight.

### 2. Native-host shadow scheduler

The host could retain text and send one prompt after every `agent_end`. This would provide app-owned IDs but would duplicate Jarvis scheduling, create crash/restart ambiguity, and risk double delivery when host and runtime state diverge.

### 3. Renderer-only queue

React could defer bridge commands until `agent_end`. This is rejected because renderer state is not process authority, can be destroyed by navigation, and cannot safely distinguish late events from a replaced runtime.

## Runtime contract

No new renderer command is required. The existing `runtime.prompt` command remains narrow and native-owned.

`RuntimeSupervisor.sendPrompt` accepts prompts only while the selected process is `ready` or `busy`:

```text
ready → {"type":"prompt","message":"..."}
busy  → {"type":"prompt","message":"...","streamingBehavior":"followUp"}
```

The supervisor must not emit another `busy` transition for a queued follow-up. Runtime events remain wrapped by the existing native-captured `projectPath` and `threadId`, so queue state cannot cross the selected scope.

Jarvis emits:

```ts
{
  type: "queue_update";
  steering: string[];
  followUp: string[];
}
```

The renderer consumes only `followUp`. It accepts at most 50 non-empty strings of at most 20,000 UTF-16 code units each. Malformed or oversized events become diagnostics and do not replace the last valid queue.

## Renderer state and UX

`TaskState` owns `followUps: string[]` because queue state has the same project/thread lifecycle as the timeline and runtime status.

- A matching `queue_update` atomically replaces the pending list.
- Project or thread selection resets the list through the existing task-state reset.
- `agent_end`, stopped/failed status, and runtime exit clear the list.
- A stale event from another project or thread is ignored before queue parsing.

A focused `FollowUpQueue` component renders inside `ChatComposer.drawer`:

- **Queued follow-ups** plus a textual count;
- an ordered semantic list with bounded visible text;
- `aria-live="polite"` so additions and removals are announced without interrupting streaming output.

While busy, the placeholder changes to **Add a follow-up…**. Enter submits through the existing composer callback while the send control remains Stop. The optimistic user timeline entry remains visible immediately; the drawer separately communicates that the request has not started yet.

## Failure handling

- A busy prompt write failure follows the existing command-correlated `host.error` path and does not create app-owned retry state.
- A Jarvis prompt preflight rejection arrives as a failed runtime `response` and is shown in the timeline.
- Malformed `queue_update` payloads are diagnostic-only; raw payloads are never rendered as HTML.
- Runtime stop, exit, replacement, and selection changes clear visible queue state.
- Aborting relies on Jarvis’s tested semantics: the active run ends and pending steering/follow-up queues are cleared before idle.

## Testing

### TypeScript

- reducer accepts a valid matching queue, clears it on an empty update and lifecycle end, rejects malformed bounds, and ignores stale scope;
- `FollowUpQueue` renders ordered, accessible text and returns no markup when empty;
- App keeps the composer writable while busy, labels it for follow-ups, sends `runtime.prompt`, shows runtime queue updates, and retains Stop.

### Swift/native probe

- the first ready prompt omits `streamingBehavior`;
- a second prompt while busy writes `streamingBehavior: "followUp"`;
- queue events retain the launch project/thread attribution;
- stopped or non-ready runtimes reject prompt delivery;
- existing generation guards continue to suppress replaced-process events.

### Full verification

```bash
npm run check
npm run macos:package
npm run macos:verify-bundle
codesign --verify --deep --strict "artifacts/Jarvis Code.app"
git diff --check
```

## Success criteria

The user can type and submit one or more follow-ups while Jarvis is working, see their authoritative FIFO order, and stop the run without leaving stale queued UI. Immediate prompts remain unchanged, queue events cannot cross project/thread scope, and the app does not duplicate or persist Jarvis queue authority.

## Deferred work

- per-item queue IDs, edit, remove, and reorder;
- steering/interrupt-now controls;
- durable queue recovery after host or runtime restart;
- simultaneous per-thread runtime queues;
- checkpoint integration and structured log export.
