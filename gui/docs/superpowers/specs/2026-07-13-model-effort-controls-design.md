# Model and Effort Controls Design

**Date:** 2026-07-13
**Status:** Historical capability design; scope and execution are governed by [`docs/PRODUCT_MASTER_PLAN.md`](../../PRODUCT_MASTER_PLAN.md)

> This document preserves the model/effort authority rationale. It is not an independent product roadmap or permission to duplicate runtime settings in renderer persistence.

## Goal

Add compact model and effort controls for the currently selected Jarvis thread without duplicating Jarvis session state or exposing a generic RPC channel to the renderer.

## Scope

This slice will:

- show the current Jarvis model and thinking level for the selected thread;
- list models available to the running Jarvis session;
- change the current thread session's model;
- show only thinking levels supported by the selected model;
- change the current thread session's thinking level;
- restore authoritative settings after thread/session restoration;
- reject stale project/thread commands and surface recoverable failures.

This slice will not:

- define project-wide or application-wide defaults;
- persist a second copy of model or effort state in `WorkspaceStore`;
- manage provider accounts, credentials, or `models.json`;
- expose model cost, endpoint, headers, or provider configuration;
- allow arbitrary renderer-authored Jarvis RPC commands;
- change settings while the runtime is starting, busy, stopping, failed, or stopped.

## Chosen approach

Use a narrow native RPC proxy in Host Contract v6.

`RuntimeSupervisor` will own the allowed Jarvis RPC operations:

- `get_available_models`
- `get_state`
- `set_model`
- `set_thinking_level`

The renderer will send typed host commands, never raw RPC payloads. The native host will validate the selected project/thread scope, write only the corresponding allowlisted RPC command, parse the response, and emit a bounded settings snapshot.

Jarvis session state remains authoritative. The app will not persist model or thinking level in `WorkspaceStore`; restoring a thread restores its Jarvis session and then hydrates its settings from Jarvis.

## Alternatives considered

### Generic renderer-to-RPC forwarding

This would require less native code, but it would let the renderer expand process authority without a versioned native contract. It is rejected because it weakens the existing host boundary and makes command validation difficult.

### Native duplicate persistence

Storing model and effort beside thread metadata would make them visible before runtime startup, but the values could diverge from the Jarvis session after CLI or external changes. It is rejected because Jarvis already owns durable session state.

## Host Contract v6

### Commands

Add three selected-scope commands:

```ts
{ type: "runtime.settings.refresh"; projectId: string; threadId: string }
{ type: "runtime.settings.setModel"; projectId: string; threadId: string; provider: string; modelId: string }
{ type: "runtime.settings.setThinkingLevel"; projectId: string; threadId: string; level: ThinkingLevel }
```

`ThinkingLevel` is exactly:

```ts
"off" | "minimal" | "low" | "medium" | "high" | "xhigh"
```

Provider and model IDs must be non-empty strings. The native host must validate that the requested project/thread pair is the currently selected pair and owns the running process before writing RPC input.

A host command acknowledgement means the native host accepted and wrote the request. It does not claim Jarvis applied the change. The renderer keeps the control pending until an authoritative settings snapshot or matching `host.error` arrives.

### Settings snapshot

Add a scoped native event:

```ts
{
  type: "runtime.settings";
  projectPath: string;
  threadId: string;
  currentModel?: {
    provider: string;
    id: string;
    name: string;
    reasoning: boolean;
  };
  thinkingLevel: ThinkingLevel;
  availableModels: Array<{
    provider: string;
    id: string;
    name: string;
    reasoning: boolean;
    supportedThinkingLevels: ThinkingLevel[];
  }>;
}
```

The event must not expose model base URLs, headers, costs, compatibility data, or credentials. Models are keyed by the pair `(provider, id)`, not by ID alone.

## Native runtime flow

### Bootstrap and refresh

1. Start or restore the selected Jarvis session using the existing ordered bootstrap.
2. Reuse the successful bootstrap `get_state` response to capture current model and thinking level.
3. Request `get_available_models` after session restoration succeeds.
4. Emit `runtime.settings` only after both state and model catalog are available.
5. On explicit refresh, request fresh state and available models and replace the prior snapshot atomically.

A settings refresh must not make runtime readiness depend on model catalog availability. Session restore can become ready even if settings hydration fails; the controls remain unavailable and a recoverable host error is emitted.

### Model change

1. Validate selected project, selected thread, runtime ownership, and ready status.
2. Confirm `(provider, modelId)` exists in the most recent native catalog.
3. Write `set_model` with native-composed fields.
4. On success, request `get_state` because Jarvis may clamp the thinking level for the new model.
5. Emit a new settings snapshot from the authoritative state and existing catalog.

### Thinking-level change

1. Validate selected scope and ready status.
2. Confirm the requested level is present in the selected model's supported levels.
3. Write `set_thinking_level`.
4. On success, request `get_state` and emit the authoritative result.

Only one model/effort mutation may be pending at a time. Duplicate clicks are ignored while pending.

## Supported thinking levels

The native projection mirrors Jarvis model semantics:

- non-reasoning models expose only `off`;
- reasoning models consider `off`, `minimal`, `low`, `medium`, and `high` supported unless their `thinkingLevelMap` entry is explicitly `null`;
- `xhigh` is supported only when it has an explicit non-null mapping;
- the current level from `get_state` remains authoritative after every change.

## Renderer state and UI

Add a small settings state model separate from the conversation reducer. It tracks:

- selected project path and thread ID;
- loading, ready, changing, and error phases;
- current model and thinking level;
- safe available-model projections;
- the pending mutation kind.

The composer footer will place compact **Model** and **Effort** controls beside the existing approval policy control.

- Model options show the human name with provider disambiguation where needed.
- Effort options show concise labels: Off, Minimal, Low, Medium, High, XHigh.
- Effort contains only levels supported by the current model.
- Both controls are disabled unless the selected project is available and runtime status is `ready`.
- Both controls are disabled while either settings mutation is pending.
- A missing current model remains visible as an unavailable value rather than silently selecting another model.
- Existing `commandIssue` treatment reports failures without discarding the last valid snapshot.

The controls follow the existing dark product UI and keyboard/focus conventions. No new inspector panel or settings screen is introduced.

## Error handling

Use specific native error codes:

- `runtime-settings-unavailable` for missing runtime/catalog/state;
- `runtime-settings-scope` for stale project/thread ownership;
- `runtime-model-not-found` for unknown provider/model pairs;
- `runtime-thinking-level-unsupported` for invalid model/level pairs;
- `runtime-settings-rpc-failed` for failed Jarvis responses or writes.

On failure:

- preserve the last valid settings snapshot;
- clear the pending renderer state;
- keep the controls disabled if no valid snapshot exists;
- emit enough diagnostic context to identify the failed operation without exposing credentials or full model configuration.

Late settings events are gated by both project path and thread ID. Responses from a stopped or replaced process are ignored.

## Testing

### TypeScript

- validate all three Host Contract v6 commands and reject malformed values;
- validate bounded `runtime.settings` events and reject duplicate/invalid model keys or unsupported level strings;
- verify stale settings events cannot update another selected project/thread;
- verify pending, disabled, model-change, effort-change, and failure UI states;
- verify model options are disambiguated and effort options match the selected model.

### Swift/native probe

- decode all three settings commands and reject malformed fields;
- prove selected project/thread/runtime scope enforcement;
- prove bootstrap state plus model catalog emits one bounded settings snapshot;
- prove model changes trigger authoritative state refresh and thinking-level clamp handling;
- prove unsupported models and levels never reach runtime stdin;
- prove one mutation at a time and stale response suppression;
- prove RPC write/error fallback emits the expected host error without replacing the last snapshot.

### Verification floor

Run:

```bash
npm run check
npm run macos:package
npm run macos:verify-bundle
codesign --verify --deep --strict "artifacts/Jarvis Code.app"
git diff --check
```

## Success criteria

- A restored thread shows the model and effort reported by its Jarvis session.
- The user can change model and effort only for the current ready thread.
- A model change cannot leave an unsupported effort selected.
- The renderer cannot send arbitrary RPC or forge settings for another thread.
- The app stores no duplicate model/effort preference outside Jarvis session state.
- All changes remain auditable through typed host commands, scoped snapshots, and diagnostics.
