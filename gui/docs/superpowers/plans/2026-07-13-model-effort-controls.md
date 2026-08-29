# Model and Effort Controls Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add authoritative, selected-thread Jarvis model and thinking-level controls to the macOS app without exposing generic RPC or duplicating session settings.

**Architecture:** Host Contract v6 adds three selected-scope commands and one bounded settings event. A dedicated renderer reducer gates snapshots by project path/thread ID, while `RuntimeSupervisor` owns the allowlisted Jarvis RPC lifecycle, catalog projection, supported-level validation, mutation serialization, and authoritative state refresh.

**Tech Stack:** React 19, TypeScript, Vitest/Testing Library, Swift/AppKit, JSON-lines Jarvis RPC, Astryx-wrapped composer UI.

**Status:** Implemented and verified on 2026-07-14; task checkboxes below preserve the original test-first execution sequence.

---

### Task 1: Host Contract v6 and renderer settings state

**Files:**
- Modify: `src/contracts/host-contract.ts`
- Modify: `src/contracts/validators.ts`
- Modify: `src/contracts/validators.test.ts`
- Create: `src/features/runtime-settings/runtime-settings-state.ts`
- Create: `src/features/runtime-settings/runtime-settings-state.test.ts`

- [ ] **Step 1: Write failing contract tests**

Add tests that require contract version 6, accept `runtime.settings.refresh`, `runtime.settings.setModel`, and `runtime.settings.setThinkingLevel`, reject blank provider/model IDs and invalid thinking levels, and validate a bounded `runtime.settings` event with unique `(provider,id)` keys and valid supported levels.

- [ ] **Step 2: Run contract tests and verify RED**

Run: `npx vitest run src/contracts/validators.test.ts`
Expected: FAIL because Host Contract v6 settings commands/events do not exist.

- [ ] **Step 3: Implement the minimal typed contract and validators**

Define `ThinkingLevel`, `RuntimeModel`, `RuntimeSettingsSnapshot`, the three commands, and the scoped event. Validate no more than 256 models, bounded non-empty identifiers/names, unique model keys, unique supported levels, and only the six allowlisted levels.

- [ ] **Step 4: Run contract tests and verify GREEN**

Run: `npx vitest run src/contracts/validators.test.ts`
Expected: PASS.

- [ ] **Step 5: Write failing reducer tests**

Cover scope reset, stale project/thread event rejection, atomic ready snapshot replacement, pending mutation preservation until snapshot, command failure preserving the last snapshot, unavailable-current-model rendering data, and provider disambiguation.

- [ ] **Step 6: Run reducer tests and verify RED**

Run: `npx vitest run src/features/runtime-settings/runtime-settings-state.test.ts`
Expected: FAIL because the reducer does not exist.

- [ ] **Step 7: Implement the renderer settings reducer and helpers**

Create a focused state module with `idle | loading | ready | changing | error` phases, selected scope, last valid snapshot, pending mutation kind, scoped host-event handling, and option-label helpers.

- [ ] **Step 8: Run reducer tests and verify GREEN**

Run: `npx vitest run src/features/runtime-settings/runtime-settings-state.test.ts`
Expected: PASS.

### Task 2: Composer model and effort controls

**Files:**
- Modify: `src/app/App.tsx`
- Modify: `src/app/App.test.tsx`
- Modify: `src/styles.css`

- [ ] **Step 1: Write failing UI tests**

Add tests proving a matching `runtime.settings` event renders Model and Effort selects, model labels are provider-disambiguated, effort options match the selected model, controls disable outside runtime `ready` and during either mutation, commands carry selected project/thread scope, stale events do not replace visible values, and host failures preserve the prior snapshot while clearing pending state.

- [ ] **Step 2: Run UI tests and verify RED**

Run: `npx vitest run src/app/App.test.tsx`
Expected: FAIL because model/effort controls are absent.

- [ ] **Step 3: Implement minimal UI integration**

Wire the runtime-settings reducer into the bridge subscription, synchronize selected scope, render compact accessible selects beside approval policy, send typed scoped commands, and keep controls pending until an authoritative snapshot or command failure.

- [ ] **Step 4: Add compact control styling**

Extend the existing composer footer styles without adding a settings screen, inspector panel, gradient, or duplicate card surface. Preserve focus visibility and disabled semantics.

- [ ] **Step 5: Run UI and contract tests and verify GREEN**

Run: `npx vitest run src/app/App.test.tsx src/features/runtime-settings/runtime-settings-state.test.ts src/contracts/validators.test.ts`
Expected: PASS.

### Task 3: Native command decoding and scoped RPC orchestration

**Files:**
- Modify: `macos/Sources/JarvisCodeApp/HostContracts.swift`
- Create: `macos/Sources/JarvisCodeApp/RuntimeSettings.swift`
- Modify: `macos/Sources/JarvisCodeApp/RuntimeSupervisor.swift`
- Modify: `macos/Sources/JarvisCodeApp/NativeHostController.swift`
- Modify: `macos/Verification/main.swift`
- Modify: `scripts/verify-native-contracts.sh`

- [ ] **Step 1: Write failing native command and runtime probes**

Add probes for decoding all three version-6 commands; rejecting malformed fields; selected project/thread/runtime ownership; ordered bootstrap catalog hydration; bounded safe model projection; supported-level derivation; authoritative refresh after model/effort mutation; mutation serialization; unknown model/unsupported level rejection before stdin; RPC failure reporting; and stale response suppression.

- [ ] **Step 2: Run native probe and verify RED**

Run: `npm run macos:test`
Expected: FAIL because Host Contract v6 and settings orchestration are absent.

- [ ] **Step 3: Implement native contract decoding and settings projection**

Add exact thinking-level decoding and a `RuntimeSettings` model that projects only provider, ID, name, reasoning, and supported levels; de-duplicates `(provider,id)` and bounds the catalog to 256 entries.

- [ ] **Step 4: Implement RuntimeSupervisor settings flow**

Reuse bootstrap `get_state`, request `get_available_models` after safe session restoration, emit only complete snapshots, keep readiness independent from settings hydration, allow only ready selected-runtime mutation calls, serialize mutations, validate against the latest native catalog, and refresh `get_state` after successful changes.

- [ ] **Step 5: Implement NativeHostController scope and errors**

Validate selected project/thread and runtime ownership for every settings command, acknowledge accepted writes only, map failures to the five specified settings error codes, and forward scoped settings snapshots without exposing raw model configuration.

- [ ] **Step 6: Run native probe and verify GREEN**

Run: `npm run macos:test`
Expected: PASS with bootstrap, mutation, rejection, and stale-response probes.

### Task 4: Full verification, review, documentation, and commit

**Files:**
- Modify: `README.md` only if the user-facing control list is documented there
- Modify: relevant roadmap/status documentation only where current milestone status is tracked

- [ ] **Step 1: Run focused tests**

Run: `npx vitest run src/contracts/validators.test.ts src/features/runtime-settings/runtime-settings-state.test.ts src/app/App.test.tsx && npm run macos:test`
Expected: PASS.

- [ ] **Step 2: Run the full verification floor**

Run: `npm run check && npm run macos:package && npm run macos:verify-bundle && codesign --verify --deep --strict "artifacts/Jarvis Code.app" && git diff --check`
Expected: all commands exit 0.

- [ ] **Step 3: Review the implementation against the approved design**

Verify no renderer-authored raw RPC, no model/effort persistence in `WorkspaceStore`, no commands outside selected ready scope, no unsupported effort after model change, bounded events, last-snapshot preservation, and stale project/thread/process suppression.

- [ ] **Step 4: Request adversarial code review and resolve confirmed issues**

Review correctness, security boundary, concurrency/stale-response behavior, accessibility, and test coverage. Fix every Critical or Important finding and rerun the affected checks.

- [ ] **Step 5: Commit the verified slice**

Run:
```bash
git add docs/superpowers/plans/2026-07-13-model-effort-controls.md src macos scripts README.md docs
git diff --cached --check
git commit -m "feat(control): add model and effort controls"
```
Expected: commit succeeds and `git status --short` is empty.
