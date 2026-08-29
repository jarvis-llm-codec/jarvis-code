# Native Git Review Workspace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a native-authorized Git review workspace that displays structured changed-file diffs, lets users mark files reviewed without changing Git, and reverts one confirmed file to `HEAD`.

**Architecture:** Host Contract v3 adds `review.refresh`, `review.revert`, and `review.snapshot`. A native `GitReviewService` invokes `/usr/bin/git` directly against only the selected security-scoped project, validates every relative path, parses status and unified hunks into structured models, and performs constrained per-file reverts. React owns ephemeral reviewed/unreviewed state and renders unified or split views in the contextual inspector.

**Tech Stack:** Swift 5.10, AppKit/WKWebView, Git CLI, React 19, TypeScript 5.8, Vitest, Testing Library.

---

## File structure

- Create `macos/Sources/JarvisCodeApp/GitReviewService.swift`: constrained Git execution, path policy, status/diff parsing, snapshot serialization, and per-file revert.
- Create `src/features/review/review-state.ts`: review reducer, selection, accepted-file tracking, and split-row derivation.
- Create `src/features/review/review-state.test.ts`: reducer and split-view behavior.
- Create `src/app/ReviewPanel.tsx`: accessible review queue, view switch, structured diff, Accept, Refresh, and Revert controls.
- Create `src/app/ReviewPanel.test.tsx`: focused review interaction tests.
- Modify synchronized TypeScript/Swift host contracts and validators for v3.
- Modify `NativeHostController.swift` to bind review commands to only the selected native project, require AppKit confirmation for revert, and perform Git work off the main queue.
- Modify `App.tsx`, `Inspector.tsx`, preview bridge, styles, docs, and probes to integrate the review workspace.

## Task 1: Host Contract v3

- [ ] Add failing validator tests proving `review.refresh` and `review.revert` require opaque project scope and a non-empty relative path.
- [ ] Add a failing validator test proving `review.snapshot` rejects malformed files, hunks, and lines.
- [ ] Run `npm test -- src/contracts/validators.test.ts` and confirm failures are caused by missing v3 review support.
- [ ] Add `ReviewFile`, `ReviewDiffHunk`, and `ReviewDiffLine` types; add the commands/event; bump all synchronized contract versions to 3.
- [ ] Run `npm test -- src/contracts/validators.test.ts` and confirm it passes.

## Task 2: Native Git authority

- [ ] Extend `macos/Verification/main.swift` first with an isolated temporary Git repository that contains a modified tracked file and an untracked file.
- [ ] Assert `GitReviewService.snapshot` returns structured additions/deletions and rejects `../` path traversal.
- [ ] Assert reverting the tracked file restores `HEAD`, reverting the untracked file removes only that file, and unrelated files remain unchanged.
- [ ] Add decoder assertions for scoped review commands.
- [ ] Run `npm run macos:test` and confirm compilation fails because `GitReviewService` and review commands do not exist.
- [ ] Implement `GitReviewService.swift` with direct `Process` arguments, no shell, `--` path separators, lexical path validation, size limits, stable file fingerprints, and structured unified-diff parsing.
- [ ] Include the service in `scripts/verify-native-contracts.sh`; wire asynchronous refresh and confirmed revert into `NativeHostController`.
- [ ] Run `npm run macos:test` and confirm all security and behavior probes pass.

## Task 3: Renderer review model

- [ ] Add failing reducer tests for refresh/loading, authoritative snapshots, project-scope reset, file selection, Accept preserving Git state, changed-fingerprint invalidation, and unified-to-split row derivation.
- [ ] Run `npm test -- src/features/review/review-state.test.ts` and confirm the missing module failure.
- [ ] Implement the smallest pure reducer and split-row helper satisfying those tests.
- [ ] Run the focused reducer test and confirm it passes.

## Task 4: Review inspector UI

- [ ] Add failing component tests proving a refresh action is available, structured lines render, Accept marks only the selected fingerprint reviewed, view mode switches, and Revert invokes the selected path.
- [ ] Add an App integration test proving opening Review sends `review.refresh` for the selected opaque project and rendering a native snapshot exposes file controls.
- [ ] Run the focused tests and confirm they fail for missing UI behavior.
- [ ] Implement `ReviewPanel`, add Review/Session inspector tabs, connect App state and bridge commands, and add a development-only preview snapshot.
- [ ] Add responsive, keyboard-visible, reduced-motion-compatible diff styles without changing the conversation-first default layout.
- [ ] Run focused component and App tests and confirm they pass.

## Task 5: Documentation and verification

- [ ] Update `ROADMAP.md`, `docs/architecture.md`, and `docs/implementation-status.md` to describe the implemented first review slice and explicitly leave artifacts, previews, memory, and keyboard queue traversal pending.
- [ ] Run `npm run test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run macos:test`, and `npm run macos:build` through `npm run check`.
- [ ] Run `npm run macos:package` and `npm run macos:verify-bundle`.
- [ ] Run `git diff --check` and inspect `git status --short` plus the final diff.
- [ ] Request an adversarial review focused on command validation, path traversal/symlink safety, destructive behavior, parser correctness, React state isolation, and accessibility; fix all confirmed important findings and rerun the affected checks.
