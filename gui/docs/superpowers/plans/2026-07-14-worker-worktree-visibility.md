# Worker Worktree Visibility Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add read-only Git worktree topology and native-proven selected runtime ownership to the Worktrees inspector.

**Architecture:** Upgrade Host Contract to v8 with `orchestration.refresh` and `orchestration.snapshot`, add a dedicated native `GitWorktreeService`, and keep renderer state gated by selected project/thread. The UI adds a fourth inspector tab backed by a focused reducer; rows are read-only and no filesystem path from the renderer is trusted.

**Tech Stack:** React 19 + TypeScript + Vitest + Testing Library, Swift/AppKit/WKWebView native host, `/usr/bin/git worktree list --porcelain`.

---

## Files

- Modify: `src/contracts/host-contract.ts` — contract v8 types for orchestration command/event and worktree summaries.
- Modify: `src/contracts/validators.ts` and `src/contracts/validators.test.ts` — command/event validation and rejection of malformed worktree payloads.
- Create: `src/features/orchestration/orchestration-state.ts` and test — reducer state, scope gating, pending/error handling.
- Create: `src/app/WorktreePanel.tsx` and test — read-only Worktrees inspector panel.
- Modify: `src/app/Inspector.tsx`, `src/app/App.tsx`, `src/app/App.test.tsx`, `src/styles.css` — tab wiring, refresh dispatch, event handling, accessible styling.
- Modify/Create Swift: `HostContracts.swift`, `GitWorktreeService.swift`, `RuntimeSupervisor.swift`, `NativeHostController.swift`, `macos/Verification/main.swift` — v8 decode, native discovery, ownership snapshot, command execution, probes.

## Tasks

### Task 1: Contract and validator RED/GREEN

- [ ] Add failing TypeScript validator tests for `orchestration.refresh`, valid `orchestration.snapshot`, and invalid unknown keys/HEAD/ownership/reason payloads.
- [ ] Run `npm test -- src/contracts/validators.test.ts`; expected failure because v8 orchestration is not implemented.
- [ ] Add Host Contract v8 worktree types and validator implementation.
- [ ] Re-run `npm test -- src/contracts/validators.test.ts`; expected pass.

### Task 2: Renderer reducer RED/GREEN

- [ ] Add failing reducer tests for loading state, matching snapshot acceptance, selected scope clearing, stale project/thread ignore, and scoped host error handling.
- [ ] Run the reducer test; expected failure because module is missing.
- [ ] Implement `orchestration-state.ts` with `idle | loading | ready | error`, one pending refresh per scope, and stale-event rejection.
- [ ] Re-run reducer test; expected pass.

### Task 3: Worktrees panel RED/GREEN

- [ ] Add failing UI tests for loading/empty/ready/runtime-owned/detached/locked/prunable/unavailable/error states and disabled refresh while loading.
- [ ] Run panel tests; expected failure because panel is missing.
- [ ] Implement `WorktreePanel.tsx` and CSS using semantic list markup and `aria-live` for errors.
- [ ] Re-run panel tests; expected pass.

### Task 4: App wiring RED/GREEN

- [ ] Add failing App tests that opening Worktrees sends `orchestration.refresh`, stale snapshots are ignored, and matching snapshots render runtime ownership.
- [ ] Run `npm test -- src/app/App.test.tsx`; expected failure because tab wiring is missing.
- [ ] Wire orchestration reducer, bridge event handling, refresh command creation, tab open refresh, and runtime status refresh when Worktrees is open.
- [ ] Re-run App tests; expected pass.

### Task 5: Native service RED/GREEN

- [ ] Add failing Swift probe coverage for worktree command decode, porcelain parsing, malformed output rejection, direct Git args, sibling worktree visibility, and ownership projection.
- [ ] Run `npm run macos:test`; expected failure because service/contracts are missing.
- [ ] Implement `GitWorktreeService`, `RuntimeSupervisor.runtimeOwnershipSnapshot()`, `NativeHostController.executeOrchestration`, and renderer-safe error mapping.
- [ ] Re-run `npm run macos:test`; expected pass.

### Task 6: Full verification and commit

- [ ] Run `npm run check`.
- [ ] Run `npm run macos:package`.
- [ ] Run `npm run macos:verify-bundle`.
- [ ] Run `codesign --verify --deep --strict "artifacts/Jarvis Code.app"`.
- [ ] Run `git diff --check`.
- [ ] Inspect `git diff --stat` and `git status --short`.
- [ ] Commit only intended files: `git commit -m "feat(control): add worktree visibility"`.
- [ ] Confirm `git status --short --branch` is clean.
