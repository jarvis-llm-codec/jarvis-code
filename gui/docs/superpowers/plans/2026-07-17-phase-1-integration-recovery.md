# Phase 1 Integration Recovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recover the blocked Phase 1 integration branch without losing newer macOS/runtime behavior, integrate the approved renderer, embedded-workspace, and Windows Host Contract v8 changes, and produce fresh verification evidence.

**Architecture:** The integration worktree remains the sole merge authority. Existing uncommitted Interface settings work is protected first, then source branches are integrated one at a time with dedicated commits. Windows changes are resolved semantically against the current integration contract: integration-owned follow-up queue, recovery, runtime-log export, capability-matrix, and native-authority behavior win over stale branch hunks, while Windows-specific documentation and fixtures are retained.

**Tech Stack:** Git worktrees, React 19, TypeScript, Vitest, AppKit/WKWebView Swift host, WinUI 3/WebView2 design artifacts, npm verification scripts.

---

## File and responsibility map

- `src/app/App.test.tsx`: renderer behavior regression coverage; preserve all integrated settings, inspector, recovery, and runtime-log tests.
- `src/app/SettingsSurface.tsx`: Interface settings surface currently present as uncommitted WIP.
- `src/app/App.tsx`, `src/app/Inspector.tsx`, `src/styles.css`: remaining renderer boundary changes from `feature/orca-renderer-ui`.
- `src/features/task/task-reducer.ts`: integration-owned follow-up queue and runtime event handling; stale Windows-side reducer hunks must not replace it.
- `src/contracts/host-contract.ts`, `src/contracts/validators.ts`, `src/contracts/validators.test.ts`: shared Host Contract v8 schema and parser.
- `src/contracts/windows-contract-fixtures.test.ts`: Windows fixture shape and authority-boundary assertions that can run on macOS.
- `docs/windows/host-contract-v8-fixtures.json`: platform fixture; describes messages but does not prove native C# enforcement.
- `docs/superpowers/plans/2026-07-14-windows-winui-migration.md`: must distinguish completed checks from failed or Windows-only gates.
- `docs/requirements/ooo/2026-07-15-embedded-worker-workspaces.md` and worker/worktree spec/plan: embedded workspace design integration.
- `JARVIS.md`: project status and durable integration evidence; update only after fresh verification.

## Task 1: Freeze the baseline and protect Interface settings WIP

- [ ] **Step 1: Record status and exact dirty paths**

Run:

```bash
git status --short --branch
git diff --check
git diff -- src/app/App.test.tsx src/app/SettingsSurface.tsx
```

Expected: only the two known Interface settings files are dirty before adding this plan.

- [ ] **Step 2: Run the focused renderer test before protection**

Run:

```bash
npx vitest run src/app/App.test.tsx
```

Expected: all App tests pass, including `shows Interface surfaces in Settings`.

- [ ] **Step 3: Commit the plan separately**

```bash
git add docs/superpowers/plans/2026-07-17-phase-1-integration-recovery.md
git commit -m "docs(plan): define phase 1 integration recovery"
```

- [ ] **Step 4: Protect only the existing Interface settings WIP**

```bash
git add src/app/App.test.tsx src/app/SettingsSurface.tsx
git commit -m "feat(ui): protect interface settings surface"
```

Expected: the integration worktree is clean.

## Task 2: Integrate the remaining renderer boundary changes

- [ ] **Step 1: Merge without committing**

```bash
git merge --no-ff --no-commit feature/orca-renderer-ui
```

Expected: conflicts may occur only in files changed by both branches.

- [ ] **Step 2: Resolve semantically**

Preserve integration-owned recovery, runtime-log export, follow-up queue, capability evidence, and current Host Contract v8. Retain renderer branch changes only where they add Settings/Inspector/UI behavior. Do not accept the renderer branch's older `JARVIS.md` wholesale.

- [ ] **Step 3: Verify renderer behavior**

```bash
git diff --check
npx vitest run src/app/App.test.tsx
```

Expected: App tests pass and no whitespace errors remain.

- [ ] **Step 4: Commit the renderer merge**

```bash
git add JARVIS.md src/app/App.test.tsx src/app/App.tsx src/app/Inspector.tsx src/app/SettingsSurface.tsx src/styles.css
git commit
```

## Task 3: Integrate embedded worker/workspace design artifacts

- [ ] **Step 1: Merge the design branch without committing**

```bash
git merge --no-ff --no-commit design/embedded-worker-workspaces
```

- [ ] **Step 2: Confirm the design keeps native authority and read-only unlinked worktrees**

Run:

```bash
rg -n "native|authority|read-only|unlinked|runtime" \
  docs/requirements/ooo/2026-07-15-embedded-worker-workspaces.md \
  docs/superpowers/specs/2026-07-14-worker-worktree-visibility-design.md \
  docs/superpowers/plans/2026-07-14-worker-worktree-visibility.md
```

Expected: the documents retain host-backed topology and do not grant renderer filesystem/process authority.

- [ ] **Step 3: Commit the embedded design merge**

```bash
git diff --check
git add docs/requirements/ooo/2026-07-15-embedded-worker-workspaces.md \
  docs/superpowers/specs/2026-07-14-worker-worktree-visibility-design.md \
  docs/superpowers/plans/2026-07-14-worker-worktree-visibility.md
git commit
```

## Task 4: Integrate Windows Host Contract v8 semantically

- [ ] **Step 1: Start a no-commit merge**

```bash
git merge --no-ff --no-commit feature/windows-winui-migration
```

- [ ] **Step 2: Resolve shared-code conflicts against current integration behavior**

For `src/features/task/task-reducer.ts`, retain the integration version, including `followUps` initialization, `queue_update`, bounded parsing, and queue clearing. For shared contract and tests, combine only missing Windows platform/fixture coverage with current v8 commands and events. For `App.test.tsx`, retain all integration tests and add only non-duplicated Windows contract assertions.

- [ ] **Step 3: Verify fixture coverage before changing assertions**

Run:

```bash
rg -n 'runtime.exportLog|orchestration.refresh|platform.*windows|projectPath' \
  docs/windows/host-contract-v8-fixtures.json \
  src/contracts/windows-contract-fixtures.test.ts \
  docs/superpowers/specs/2026-07-14-windows-winui-migration-design.md
```

Expected: distinguish already-present fixture entries from genuinely missing assertions. Do not add duplicate contract commands merely because an earlier review summary is stale.

- [ ] **Step 4: Add a failing test only for a confirmed missing macOS-verifiable guarantee**

If the merged fixture test does not assert native authority metadata and Windows-only enforcement status, add assertions for those documented facts first and run:

```bash
npx vitest run src/contracts/windows-contract-fixtures.test.ts
```

Expected RED: the assertion fails because the fixture or documentation lacks the confirmed field. If existing coverage already proves the requirement, do not manufacture a failing test or change production code.

- [ ] **Step 5: Make the minimum fixture/document change and rerun focused tests**

```bash
npx vitest run src/contracts/windows-contract-fixtures.test.ts src/contracts/validators.test.ts
```

Expected: focused contract tests pass.

## Task 5: Correct verification claims and preserve the Windows trust boundary

- [ ] **Step 1: Correct the migration plan's completed-state claims**

In `docs/superpowers/plans/2026-07-14-windows-winui-migration.md`, record the historical `npm run check` failure accurately and leave the gate pending until this integration worktree completes a fresh run. Keep WinUI 3 build, WebView2 runtime, native path canonicalization/containment, MSIX packaging, and Windows signing explicitly Windows-only and unverified.

- [ ] **Step 2: Document native conformance requirements without faking TypeScript enforcement**

Ensure the Windows design/plan requires future C# host tests for selected-project membership, drive-letter case normalization, UNC rejection/allowlisting, traversal, junction/symlink escape, long paths, and process-tree cleanup. Shared TypeScript validation may validate message shape only; it must not claim filesystem authority enforcement.

- [ ] **Step 3: Verify documentation consistency**

```bash
rg -n "Contract v[0-9]+|contractVersion|Windows-only|unverified|UNC|junction|native" \
  README.md ROADMAP.md docs/architecture.md docs/implementation-status.md \
  docs/superpowers/plans/2026-07-14-windows-winui-migration.md \
  docs/superpowers/specs/2026-07-14-windows-winui-migration-design.md
```

Expected: Contract v8 is consistent and no document claims a runnable or verified Windows host.

- [ ] **Step 4: Commit the semantic Windows merge**

```bash
git diff --check
git add README.md ROADMAP.md docs/architecture.md docs/implementation-status.md \
  docs/superpowers/plans/2026-07-14-windows-winui-migration.md \
  docs/superpowers/specs/2026-07-14-windows-winui-migration-design.md \
  docs/windows/host-contract-v8-fixtures.json \
  src/app/App.test.tsx src/contracts/host-contract.ts src/contracts/validators.ts \
  src/contracts/validators.test.ts src/contracts/windows-contract-fixtures.test.ts \
  src/features/task/task-reducer.ts
git commit
```

## Task 6: Full verification and durable status update

- [ ] **Step 1: Run focused regression tests**

```bash
npx vitest run src/app/App.test.tsx src/contracts/validators.test.ts src/contracts/windows-contract-fixtures.test.ts
```

- [ ] **Step 2: Run the full repository check**

```bash
npm run check
```

Expected: Vitest, TypeScript, ESLint, production build, native contract probe, and Swift build exit 0.

- [ ] **Step 3: Run macOS packaging gates**

```bash
npm run macos:package
npm run macos:verify-bundle
codesign --verify --deep --strict "artifacts/Jarvis Code.app"
git diff --check
```

Expected: each command exits 0. These commands do not validate WinUI 3, WebView2, MSIX, Windows path security, or Windows signing.

- [ ] **Step 4: Review the final diff and status**

```bash
git status --short --branch
git log --oneline --decorate -12
git diff main...HEAD --stat
git diff main...HEAD --check
```

- [ ] **Step 5: Update durable project memory**

Update `JARVIS.md` NOW/MAP/WHY/RAW with the actual integrated commits, fresh command evidence, remaining Windows-only risks, and next action. Do not claim Windows implementation or verification.

- [ ] **Step 6: Commit the status update**

```bash
git add JARVIS.md docs/superpowers/plans/2026-07-17-phase-1-integration-recovery.md
git commit -m "docs(control): record phase 1 integration evidence"
```
