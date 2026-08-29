# Native Approval Policy Design

**Status:** Historical capability design; scope and execution are governed by [`docs/PRODUCT_MASTER_PLAN.md`](../../PRODUCT_MASTER_PLAN.md)

> This document preserves the approval-policy contract rationale. It is not an independent product roadmap or permission to alter the current shell.

## Goal

Add the first Milestone 5 control surface: a durable per-thread Manual / Auto / Skip policy for blocking Jarvis extension UI requests, enforced by the native macOS host and represented honestly in the task timeline.

## User-facing semantics

- **Manual** preserves current behavior. Confirm, select, input, and editor requests wait for an explicit user response.
- **Auto** automatically answers only confirm requests with `confirmed: true`. Select, input, and editor requests still wait for the user because the host cannot safely invent a value.
- **Skip** answers confirm requests with `confirmed: false` and cancels select, input, and editor requests.
- Existing and newly created threads default to Manual.
- The selected thread's policy is always visible and can be changed while its runtime is stopped, ready, or busy.
- An automatically handled request remains visible as a resolved timeline item with the policy and resulting decision. Automatic decisions must never disappear into diagnostics only.

## Architecture

Host Contract v5 adds an `ApprovalPolicy` union, an `approvalPolicy` field to each `ThreadSummary`, and a scoped `thread.setApprovalPolicy` command carrying `projectId`, `threadId`, and `policy`.

`WorkspaceStore` is the durable authority. It persists the policy with thread metadata, migrates older stored threads to Manual, and rejects updates for a thread outside the supplied project. `NativeHostController` additionally requires the target project and thread to be the current native selection before updating the store or the active runtime.

`RuntimeSupervisor` receives the selected thread's policy at launch and supports updating that policy without restarting the process. It intercepts only blocking `extension_ui_request` methods:

- Manual: forward unchanged.
- Auto + confirm: write one affirmative `extension_ui_response`.
- Auto + select/input/editor: forward unchanged.
- Skip + confirm: write one negative `extension_ui_response`.
- Skip + select/input/editor: write one cancelled `extension_ui_response`.

For automatic handling, the supervisor forwards the original request once with native-added resolution metadata after successfully writing the response. The task reducer turns that metadata into an already-resolved approval timeline item. If writing the automatic response fails, the request is forwarded unresolved and the host reports a recoverable runtime error so the user is not shown a false decision.

## Renderer

The workspace header gains a compact three-option approval control tied to the selected thread. It uses native buttons with radio-group semantics, visible focus, and a concise explanation of Auto's limited scope. The control is disabled while no available project/thread is selected or while a policy command is pending.

The renderer sends only native-owned project/thread IDs and the selected policy. It does not apply automatic responses itself. A policy change becomes visible only after the authoritative `workspace.snapshot` returns the stored value.

Resolved automatic timeline cards show `Auto approved`, `Skip declined`, or `Skip cancelled`. They expose no response controls. Manual cards retain the existing interaction and error behavior.

## Invariants and failure handling

1. A renderer cannot change the policy of an unselected or cross-project thread.
2. Every thread has exactly one valid policy; malformed or legacy values normalize to Manual.
3. A blocking request receives at most one policy-generated response.
4. Auto never invents select, input, or editor values.
5. Skip never approves a confirm request.
6. Automatic decisions are shown only after the runtime write succeeds.
7. Runtime events remain attributed to the project and thread captured at launch; stale events cannot affect the selected thread's timeline.
8. Switching projects or threads stops the prior runtime as before and loads the newly selected thread's persisted policy.

## Testing

- TypeScript validators accept Contract v5 policy fields and reject missing or invalid values.
- Reducer tests cover automatic resolved cards and stale project/thread rejection.
- App tests cover scoped policy commands, authoritative snapshot updates, disabled states, and no response controls for automatic decisions.
- Swift decoder probes reject missing/invalid policy commands.
- Workspace probes cover defaulting, persistence recreation, legacy migration, and cross-project update rejection.
- Runtime probes exercise exact Manual, Auto, and Skip JSON writes for confirm/select/input/editor requests, including the Auto manual-fallback cases.
- Full `npm run check`, packaging, bundle verification, and `git diff --check` remain required.

## Out of scope

- Automatically selecting options or generating text/editor input.
- Tool-specific allowlists, remembered per-tool decisions, filesystem permission bypasses, or shell-command policy.
- Model/effort controls, queued follow-ups, worker/worktree orchestration, checkpoints, and log export.
