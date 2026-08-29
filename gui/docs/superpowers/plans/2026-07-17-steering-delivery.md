# Steering Delivery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:test-driven-development and execute every RED/GREEN gate below in order.

**Goal:** Add explicit Steer next versus Follow up delivery for busy prompts, correct authoritative queue and capability evidence, and remove confirmed stale verification/status documentation.

**Architecture:** Host Contract v9 extends only `runtime.prompt` with optional delivery. The native supervisor remains scheduling authority and translates busy delivery to Jarvis `prompt.streamingBehavior`; renderer state mirrors scoped `queue_update` arrays without owning or replaying them. Capability matrix schema v2 records richer-equivalent RPC mappings.

**Tech Stack:** React 19, TypeScript, Vitest, Swift/AppKit, Jarvis JSONL RPC, generated JSON evidence.

---

## File and responsibility map

- `src/contracts/host-contract.ts`, `src/contracts/validators.ts`: v9 prompt delivery type and validation.
- `src/features/task/task-state.ts`, `src/features/task/task-reducer.ts`: atomic steering/follow-up queue state.
- `src/app/RuntimeQueue.tsx`, `src/app/App.tsx`, `src/styles.css`: accessible queue groups and busy delivery control.
- `macos/Sources/JarvisCodeApp/HostContracts.swift`: v9 decoding and bounded delivery enum.
- `macos/Sources/JarvisCodeApp/NativeHostController.swift`, `RuntimeSupervisor.swift`: native state-aware translation.
- `macos/Verification/main.swift`: executable prompt-delivery probe.
- `scripts/generate-capability-matrix.mjs`: schema v2 exact/richer-equivalent evidence.
- `docs/windows/host-contract-v9-fixtures.json`: shared Windows-shaped v9 fixture only.
- `README.md`, `ROADMAP.md`, `docs/architecture.md`, `docs/implementation-status.md`: current verified status.
- `docs/superpowers/plans/2026-07-17-phase-1-integration-recovery.md`: remove unsupported Vitest flags.

## Task 1: Contract v9 and generated capability evidence

- [x] Add failing validator tests requiring `HOST_CONTRACT_VERSION === 9`, accepting omitted/`followUp`/`steer` delivery, and rejecting any other value.
- [x] Add failing generator tests requiring `steer` and `follow_up` to be `direct` with `mappingKind: "richer-equivalent"`, `hostCommands: ["runtime.prompt"]`, and `runtimeCommands: ["prompt"]`.
- [x] Run `npx vitest run src/contracts/validators.test.ts && node --test scripts/generate-capability-matrix.node-test.mjs`; expect failures for v8 and missing mappings.
- [x] Implement `PromptDelivery`, v9 command validation, and schema-v2 mapping descriptors.
- [x] Regenerate `docs/capabilities/cli-rpc-to-gui.json` from `/Users/andrewkim/.local/share/jarvis-code/pi/packages/coding-agent/src/modes/rpc/rpc-types.ts`.
- [x] Run the same tests; expect pass.

## Task 2: Authoritative dual queue state and UI

- [x] Add failing reducer tests proving both arrays update atomically, malformed steering or follow-up preserves both, stale scope is ignored, and lifecycle events clear both.
- [x] Rename the queue component test to `RuntimeQueue.test.tsx` and add failing tests for separate Steering next and Queued follow-ups groups with bounded visible text.
- [x] Add failing App tests proving Follow up is default, Steer next changes placeholder and busy command delivery, selection resets after ready, and both queues render only for selected scope.
- [x] Run `npx vitest run src/features/task/task-reducer.test.ts src/app/RuntimeQueue.test.tsx src/app/App.test.tsx`; expect failures for missing state/UI.
- [x] Implement `steering` state, shared bounded parser, `RuntimeQueue`, delivery menu, reset behavior, and restrained styles.
- [x] Run the same focused tests; expect pass.

## Task 3: Native state-aware delivery

- [x] Add failing Swift probe cases for v9 command decoding, invalid delivery rejection, ready prompt omission, busy follow-up, busy steer, and scoped queue forwarding.
- [x] Run `npm run macos:test`; expect failure while native contract remains v8 and `sendPrompt` has no delivery input.
- [x] Implement `PromptDelivery`, v9 decoder wiring, controller forwarding, and `RuntimeSupervisor.sendPrompt(_:delivery:)` with native ready/busy enforcement and Follow up default.
- [x] Run `npm run macos:test`; expect pass.

## Task 4: Windows fixture and stale documentation errors

- [x] Rename `docs/windows/host-contract-v8-fixtures.json` to `host-contract-v9-fixtures.json`; update fixture tests to require both prompt delivery shapes and retain explicit Windows-only native-conformance language.
- [x] Update current contract references to v9 while preserving clearly historical v8 branch evidence.
- [x] Mark checkpoint recovery and structured runtime-log export implemented in `ROADMAP.md` and `docs/implementation-status.md`; remove stale architecture next-seam text.
- [x] Replace every Phase 1 Vitest command that passes the Jest-only serial flag with supported `npx vitest run ...` commands.
- [x] Run `npx vitest run src/contracts/windows-contract-fixtures.test.ts` and `rg -n -- '--run''InBand' docs`; expect fixture pass and no unsupported flags.

## Task 5: Full verification, review, and integration

- [x] Run `npx vitest run src/contracts/validators.test.ts src/features/task/task-reducer.test.ts src/app/RuntimeQueue.test.tsx src/app/App.test.tsx src/contracts/windows-contract-fixtures.test.ts`.
- [x] Run `npm run check`.
- [x] Run `npm run macos:package`, `npm run macos:verify-bundle`, and `codesign --verify --deep --strict "artifacts/Jarvis Code.app"`.
- [x] Run `git diff --check`, inspect `git status --short --branch`, and review the complete branch diff against this plan.
- [x] Resolve every confirmed Critical/Important review issue and rerun affected checks.
- [x] Prevent root Vitest from collecting sibling `.worktrees/**` tests and synchronize the dual-queue native probe callback state.
- [x] Commit the verified feature, fast-forward/merge it to `main`, rerun the final focused/full gates on `main`, and update operational project memory with concrete evidence.
