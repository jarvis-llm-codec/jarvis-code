# Native Approval Policy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a durable, native-enforced per-thread Manual / Auto / Skip approval policy with authoritative renderer controls and auditable automatic decisions.

**Architecture:** Host Contract v5 carries policy in thread snapshots and a scoped policy-update command. `WorkspaceStore` owns persistence and migration; `NativeHostController` enforces current project/thread scope; `RuntimeSupervisor` owns automatic responses and only emits resolved metadata after a successful write. React renders the authoritative policy and resolved approval timeline state without making policy decisions itself.

**Tech Stack:** Swift/AppKit/WKWebView, React 19, TypeScript, Vitest/Testing Library, Swift executable verification probe.

---

## Invariants

1. Policy is one of `manual`, `auto`, or `skip`; missing legacy storage normalizes to `manual`.
2. A policy update must match both the selected native project and selected native thread.
3. `manual` forwards all blocking requests unchanged.
4. `auto` answers only `confirm` with `confirmed: true`; select/input/editor remain manual.
5. `skip` answers confirm with `confirmed: false` and cancels select/input/editor.
6. An automatic decision is emitted to the renderer only after its response write succeeds.
7. One blocking request receives at most one policy-generated response.
8. Runtime event attribution remains bound to the project/thread captured at launch.
9. Renderer policy state changes only from `workspace.snapshot`, never optimistically.

### Task 1: Host Contract v5

**Files:**
- Modify: `src/contracts/host-contract.ts`
- Modify: `src/contracts/validators.ts`
- Test: `src/contracts/validators.test.ts`
- Modify: `macos/Sources/JarvisCodeApp/HostContracts.swift`
- Test: `macos/Verification/main.swift`

- [ ] **Step 1: Write failing TypeScript validator tests**

Add `approvalPolicy: "manual"` to valid thread fixtures. Assert a v5 `thread.setApprovalPolicy` command parses only with non-empty `projectId`, `threadId`, and a valid policy. Assert workspace snapshots reject missing/invalid policy fields.

```ts
expect(parseHostCommand({
  id: "policy-1",
  contractVersion: 5,
  type: "thread.setApprovalPolicy",
  projectId: "project-1",
  threadId: "thread-1",
  policy: "auto",
})).toMatchObject({ policy: "auto" });

expect(parseHostCommand({
  id: "policy-2",
  contractVersion: 5,
  type: "thread.setApprovalPolicy",
  projectId: "project-1",
  threadId: "thread-1",
  policy: "always",
})).toBeNull();
```

- [ ] **Step 2: Run the focused validator test and confirm RED**

Run: `npm test -- src/contracts/validators.test.ts`
Expected: FAIL because contract v5, policy fields, and command type do not exist.

- [ ] **Step 3: Implement the TypeScript v5 types and validators**

Add:

```ts
export const HOST_CONTRACT_VERSION = 5 as const;
export type ApprovalPolicy = "manual" | "auto" | "skip";
```

Add `approvalPolicy: ApprovalPolicy` to `ThreadSummary`, add the scoped command union member, validate all three policy strings, and require policy on every decoded `ThreadSummary`.

- [ ] **Step 4: Add failing Swift decoder probes**

Decode one valid policy command and reject missing and invalid policy values using contract version 5.

- [ ] **Step 5: Implement Swift v5 command decoding**

Add `ApprovalPolicy: String, Codable`, `threadSetApprovalPolicy`, and `policy` on `HostCommand`. Decode project/thread/policy together and reject unknown strings as `invalidField("policy")`.

- [ ] **Step 6: Run focused checks and confirm GREEN**

Run: `npm test -- src/contracts/validators.test.ts && npm run macos:test`
Expected: validator tests and native contract probe pass.

### Task 2: Durable Per-Thread Policy

**Files:**
- Modify: `macos/Sources/JarvisCodeApp/ProjectAccessStore.swift`
- Test: `macos/Verification/main.swift`

- [ ] **Step 1: Write failing workspace probes**

Cover:
- new threads default to `.manual`;
- changing thread 1 to `.auto` survives store recreation;
- thread 2 remains `.manual`;
- `setApprovalPolicy(projectId:threadId:policy:)` rejects cross-project/thread scope;
- schema-v2 stored records without policy migrate to `.manual`.

- [ ] **Step 2: Run the native probe and confirm RED**

Run: `npm run macos:test`
Expected: compile/probe failure because policy persistence APIs do not exist.

- [ ] **Step 3: Implement storage schema migration and scoped mutation**

Increment stored schema to 3. Decode legacy schema 2 through explicit legacy structs, assign `.manual`, then save schema 3. Add `approvalPolicy` to stored and summary records and implement:

```swift
@discardableResult
func setApprovalPolicy(
    projectId: String,
    threadId: String,
    policy: ApprovalPolicy
) throws -> WorkspaceThreadSummary
```

The method must find a thread whose `id` and `projectId` both match, update its timestamp, save, and otherwise throw `threadNotFound`.

- [ ] **Step 4: Run the native probe and confirm GREEN**

Run: `npm run macos:test`
Expected: default, persistence, migration, and cross-project probes pass.

### Task 3: Native Runtime Enforcement

**Files:**
- Modify: `macos/Sources/JarvisCodeApp/RuntimeSupervisor.swift`
- Test: `macos/Verification/main.swift`

- [ ] **Step 1: Write failing runtime protocol probes**

Use a fake runtime that emits confirm/select/input/editor `extension_ui_request` frames and logs stdin. Verify exact behavior for each policy:

| Policy | confirm | select/input/editor |
|---|---|---|
| manual | forwarded unresolved, no write | forwarded unresolved, no write |
| auto | writes `{type:"extension_ui_response",id,confirmed:true}` then emits resolved request | forwarded unresolved, no write |
| skip | writes `{...,confirmed:false}` then emits resolved request | writes `{...,cancelled:true}` then emits resolved request |

Also verify duplicate request IDs produce at most one automatic write and a forced write failure emits the original unresolved request plus `approval-auto-response-failed`.

- [ ] **Step 2: Run the native probe and confirm RED**

Run: `npm run macos:test`
Expected: compile/probe failure because runtime policy launch/update/interception does not exist.

- [ ] **Step 3: Implement minimal runtime policy state**

Change `start` to accept `approvalPolicy`, store it for the active launch, add `setApprovalPolicy(_:)`, and clear the generated-response ID set when the process resets. In `consumeRuntimeLine`, route only `extension_ui_request` through a helper that:

1. validates non-empty `id` and one of confirm/select/input/editor methods;
2. computes a policy response or returns the original request for manual fallback;
3. writes the response once;
4. adds `nativeResolution` metadata only after successful write;
5. on write failure calls `onError` and emits the original request unchanged.

Use metadata shaped as:

```json
{
  "nativeResolution": {
    "policy": "auto",
    "decision": "approved"
  }
}
```

Allowed decisions are `approved`, `declined`, and `cancelled`.

- [ ] **Step 4: Run the native probe and confirm GREEN**

Run: `npm run macos:test`
Expected: all policy matrices, duplicate protection, fallback, and existing session-order probes pass.

### Task 4: Native Controller Orchestration

**Files:**
- Modify: `macos/Sources/JarvisCodeApp/NativeHostController.swift`
- Test: `macos/Verification/main.swift`

- [ ] **Step 1: Add failing scope/update probes where controller-independent seams permit**

Exercise the exact selection predicate through a small internal helper or store/controller-safe function: mismatched project or thread must reject; exact selected scope updates storage and the active runtime policy.

- [ ] **Step 2: Implement command execution and snapshot authority**

Handle `thread.setApprovalPolicy` by requiring:

```swift
snapshot.selectedProjectId == command.projectId
snapshot.selectedThreadId == command.threadId
selectedThreadId == command.threadId
```

Then persist, call `runtime.setApprovalPolicy`, emit `workspace.snapshot`, and acknowledge. Include `approvalPolicy` in every thread payload. Pass the selected thread policy into `runtime.start`.

- [ ] **Step 3: Run native checks**

Run: `npm run macos:test && npm run macos:build`
Expected: native probe and Swift debug build pass.

### Task 5: Renderer Policy State and Timeline Resolution

**Files:**
- Modify: `src/features/task/task-state.ts`
- Modify: `src/features/task/task-reducer.ts`
- Test: `src/features/task/task-reducer.test.ts`
- Modify: `src/app/Timeline.tsx`
- Modify: `src/app/App.tsx`
- Test: `src/app/App.test.tsx`
- Modify: `src/platform/preview-bridge.ts`
- Modify: `src/styles.css`

- [ ] **Step 1: Write failing reducer tests**

Add policy to thread fixtures. Dispatch automatic resolved requests and assert approval items contain immutable resolution state. Dispatch the same event under a stale project path or thread ID and assert no timeline mutation.

```ts
expect(state.timeline.at(-1)).toMatchObject({
  type: "approval",
  status: "resolved",
  resolution: { policy: "auto", decision: "approved" },
});
```

- [ ] **Step 2: Run reducer tests and confirm RED**

Run: `npm test -- src/features/task/task-reducer.test.ts`
Expected: FAIL because native resolution metadata is not modeled.

- [ ] **Step 3: Implement reducer resolution modeling**

Extend `ApprovalTimelineItem` with `status: "pending" | "resolved"` and optional typed `resolution`. Validate native metadata strictly; malformed metadata becomes a diagnostic and never creates a falsely resolved item.

- [ ] **Step 4: Write failing App/UI tests**

Cover:
- Manual/Auto/Skip are a named radiogroup reflecting selected thread snapshot state;
- selecting Auto sends exactly one scoped v5 command;
- UI remains Manual until a later authoritative snapshot reports Auto;
- control disables with no selected/available project-thread or while command is pending;
- command rejection re-enables the control without changing displayed policy;
- resolved automatic cards show `Auto approved`, `Skip declined`, or `Skip cancelled` and expose no response buttons.

- [ ] **Step 5: Run App tests and confirm RED**

Run: `npm test -- src/app/App.test.tsx`
Expected: FAIL because policy controls and resolved-card behavior do not exist.

- [ ] **Step 6: Implement the compact policy control and resolved cards**

Derive policy only from the selected `ThreadSummary`. Send:

```ts
bridge.send({
  type: "thread.setApprovalPolicy",
  projectId: selectedProject.id,
  threadId: selectedThread.id,
  policy,
});
```

Track only pending command state locally. Render native `<button role="radio">` controls in a labeled `role="radiogroup"`, add the limited-Auto explanation, and suppress `onRespond` controls for resolved items.

- [ ] **Step 7: Update preview fixtures and styling**

Give preview threads `approvalPolicy: "manual"`; simulate authoritative snapshots after policy commands. Add focused, reduced-motion-safe styles under `.approval-policy-*` and `.approval-card.is-resolved` without adding decorative surfaces.

- [ ] **Step 8: Run focused renderer checks and confirm GREEN**

Run: `npm test -- src/contracts/validators.test.ts src/features/task/task-reducer.test.ts src/app/App.test.tsx && npm run typecheck && npm run lint`
Expected: focused tests, TypeScript, and ESLint pass.

### Task 6: Full Verification and Documentation

**Files:**
- Modify: `README.md`
- Modify: `ROADMAP.md`
- Modify: `docs/architecture.md`
- Modify: `docs/status.md`

- [ ] **Step 1: Document Host Contract v5 and Milestone 5 behavior**

Record native policy authority, exact Manual/Auto/Skip semantics, persistence/migration, automatic decision audit trail, and explicit out-of-scope items.

- [ ] **Step 2: Run the complete verification floor**

Run:

```bash
npm run check
npm run macos:package
npm run macos:verify-bundle
codesign --verify --deep --strict "artifacts/Jarvis Code.app"
git diff --check
git status --short
```

Expected: all tests/typecheck/lint/build/native probes pass; package and bundle verification pass; code signature validates; no whitespace errors; only intended Milestone 5 files are modified.

- [ ] **Step 3: Review the final diff against all nine invariants**

Confirm contract parity, migration safety, selected-scope enforcement, write-before-resolution ordering, duplicate protection, stale event rejection, authoritative snapshot behavior, disabled state behavior, and no automatic value invention.
