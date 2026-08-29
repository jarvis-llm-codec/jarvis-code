# Steering Delivery Design

**Date:** 2026-07-17
**Status:** Historical capability design; scope and execution are governed by [`docs/PRODUCT_MASTER_PLAN.md`](../../PRODUCT_MASTER_PLAN.md)

> This document preserves steering-delivery rationale. It is not an independent product roadmap or a waiver of the real-host/runtime acceptance gate.

## Goal

Let a user choose whether a prompt submitted while Jarvis is busy should guide the current run at the next safe boundary (**Steer next**) or wait for a later turn (**Follow up**), without moving scheduling authority out of Jarvis RPC.

## Confirmed baseline and defects

- The current busy composer always sends `runtime.prompt`; native code always adds `streamingBehavior: "followUp"`.
- Jarvis RPC already supports `prompt.streamingBehavior: "steer" | "followUp"` and emits both `queue_update.steering` and `queue_update.followUp`.
- The generated capability matrix incorrectly labels `steer` and `follow_up` as merely planned even when the GUI uses the richer `prompt.streamingBehavior` equivalent.
- `ROADMAP.md`, `docs/implementation-status.md`, and an architecture next-seam still describe implemented checkpoint/log/settings work as pending.
- The Phase 1 plan contains a Jest-only serial-execution flag that Vitest 3 rejects.

## Approaches considered

### 1. Prompt delivery field — selected

Add an optional `delivery: "steer" | "followUp"` to Host Contract `runtime.prompt`. The native supervisor applies it only while busy and defaults missing delivery to `followUp`. Ready prompts stay immediate and omit `streamingBehavior`.

This preserves the existing narrow command, allows backward-compatible busy behavior inside the new contract, and maps exactly to Jarvis's richer prompt API.

### 2. Separate `runtime.steer` and `runtime.followUp` commands

This is explicit but duplicates prompt validation, command handling, UI submission, and capability evidence. It also makes ready-vs-busy behavior harder to keep consistent.

### 3. Renderer-only scheduling

Rejected. React must not defer, replay, or reorder work. Jarvis remains the only queue authority.

## Contract and native behavior

Host Contract advances from v8 to v9 because command shape changes across renderer, macOS host, future Windows fixtures, and bridge validation.

```ts
type PromptDelivery = "steer" | "followUp";

type RuntimePromptCommand = CommandBase & {
  type: "runtime.prompt";
  text: string;
  delivery?: PromptDelivery;
};
```

Native decoding rejects any other delivery value. `RuntimeSupervisor.sendPrompt` behaves as follows:

| Runtime state | Delivery input | Jarvis RPC write |
| --- | --- | --- |
| ready | absent or either valid value | `{ type: "prompt", message }` |
| busy | absent | `{ type: "prompt", message, streamingBehavior: "followUp" }` |
| busy | `followUp` | same as above |
| busy | `steer` | `{ type: "prompt", message, streamingBehavior: "steer" }` |
| other | any | reject as not ready |

The native host remains responsible for process state. A renderer cannot force streaming delivery while the process is ready or stopped.

## Renderer behavior

- Follow up remains the default for every thread and every new busy run.
- While busy, a compact menu in the composer exposes **Follow up** and **Steer next** with `menuitemradio` semantics.
- Placeholder text mirrors the selection: **Add a follow-up…** or **Steer the current run…**.
- The selected delivery is included only on busy `runtime.prompt` commands.
- Delivery resets to Follow up on thread change and when the runtime leaves busy state.
- Stop remains visible and unchanged.

## Queue state and presentation

`TaskState` stores `steering` and `followUps`. A `queue_update` replaces both arrays atomically after applying the existing count/string bounds to each. A malformed array preserves the last valid pair and adds one diagnostic.

The composer drawer presents one `RuntimeQueue` region with two named groups:

1. **Steering next** — guidance Jarvis will apply to the current run at its next safe boundary.
2. **Queued follow-ups** — requests Jarvis will run as later turns.

Project/thread selection, ready/stopped/failed status, `agent_end`, runtime exit, and runtime failure clear both arrays.

## Capability evidence

The generated matrix moves to schema v2. Each direct row records:

- `hostCommands`;
- `runtimeCommands` searched in `RuntimeSupervisor`;
- `mappingKind: "exact" | "richer-equivalent"`.

`steer` and `follow_up` become direct richer-equivalent mappings through `runtime.prompt` → RPC `prompt.streamingBehavior`. `set_session_name` remains documented as a richer equivalent through first-prompt orchestration. Generated hashes continue detecting stale evidence.

## Windows boundary

The checked-in Windows fixture advances to v9 and includes both prompt delivery values. This proves only shared JSON shape. A future C# host must still enforce selected runtime ownership and ready/busy process state; macOS tests do not claim Windows runtime enforcement.

## Error handling

- Invalid delivery fails contract parsing before execution.
- Busy write failures follow the existing command-correlated host error path and create no renderer queue state.
- Malformed queue updates remain diagnostic-only and never render raw payloads.
- Default Follow up preserves behavior for an older renderer command shape within v9.

## Verification

- Contract parser tests for v9, valid delivery, invalid delivery, and omitted delivery.
- Reducer tests for atomic steering/follow-up replacement, bounds, stale scope, and lifecycle clearing.
- Component/App tests for delivery menu semantics, default behavior, steer command payload, reset, and both queue groups.
- Native probe for immediate, follow-up, and steer writes plus scoped queue events.
- Capability generator tests for exact and richer-equivalent evidence.
- Full `npm run check`, macOS package/bundle/signature gates, and diff/status review.

## Deferred

- Steering mode (`all` vs `one-at-a-time`) preferences.
- Queue item editing, deletion, reordering, persistence, or app-owned replay.
- Simultaneous runtime queues.
