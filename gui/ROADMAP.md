# Jarvis Code Desktop roadmap

> **Canonical source:** [`docs/PRODUCT_MASTER_PLAN.md`](docs/PRODUCT_MASTER_PLAN.md). This file is a short execution index, not a second product plan. Dated capability plans and old milestone checkboxes are historical evidence and must not be read as current release claims.

**Reviewed:** 2026-08-17
**Current state:** active rebuild; packaged-runtime and visual acceptance gates are open

## Product direction

- macOS first: AppKit + WKWebView native host.
- Shared renderer: React + Jarvis-owned Astryx wrappers.
- Runtime: existing local Jarvis CLI/JLC supervised by the native host.
- Windows later: WinUI 3 + C#/.NET + WebView2, after the shared contract and macOS product are stable.
- Product shape: conversation-first 2+1 shell with a project/thread rail, central work surface, and contextual Inspector.

## Execution gates

| Gate | Purpose | State |
|---|---|---|
| G0 — authority/baseline | One master plan, no conflicting executable plans, current dirty worktree recorded | **In progress** |
| G1 — real host/runtime | Finder-launched package reaches `host.ready`, discovers the real CLI, completes a real prompt/stream/stop or recovery | **Open / blocking** |
| G2 — target shell | 2+1 layout, Settings return, Worktree context, Inspector collapse, narrow/keyboard/reduced-motion states accepted | **Open / blocking** |
| G3 — core loop | Real project → thread → prompt → progress → result flow through packaged app | **Not accepted** |
| G4 — contextual capabilities | Runtime, Worktree, Source Control, Artifact, approvals, settings, queues, stats, and recovery placed in the new shell | **Not accepted** |
| G5 — contract expansions | Explorer/editor, attachments, Sources & Outputs, Worktree Chat, bounded tests added only with typed contracts | **Deferred** |
| G6 — release | accessibility, long-run, performance, signing, notarization, distribution, rollback | **Not started** |

## Current implementation evidence

Native and contract slices exist in the repository, including project persistence, supervised runtime code, Git review, bounded artifact handling, read-only worktree visibility, approvals, model/effort, queues, stats, exports, and recovery. That inventory does not mean the current renderer exposes them correctly.

The current uncommitted renderer reset is a minimal conversation shell. It intentionally removed legacy screen files, and its vertical-slice test asserts that legacy labels are absent. That is not the target product acceptance test. Until the target shell and real host gates pass, the current renderer is **in-progress replacement code**, not a shipped product.

The fresh verification record in [`docs/rebuild-evidence/2026-08-17-verification.md`](docs/rebuild-evidence/2026-08-17-verification.md) records passing static/build/package checks and explicitly leaves Finder `host.ready`, real runtime discovery/prompt, packaged screenshots, and Windows parity open.

## Phase order

1. **Authority and baseline freeze** — preserve the current diff, classify preserve/adapt/replace/defer, and make all docs point to the master plan.
2. **Host/runtime recovery** — prove the actual Finder-launched path before UI feature breadth.
3. **Target shell** — implement and visually accept the conversation-first 2+1 navigation state machine.
4. **Core conversation integration** — connect the accepted shell to the real bridge/runtime and fix Settings return and scoped navigation.
5. **Contextual capability reintegration** — restore existing native-backed Runtime, Worktree, Source Control, Artifact, and settings behavior one seam at a time.
6. **Contract expansion** — separately plan Explorer/editor, attachments, Sources & Outputs, Worktree Chat, and bounded test execution only if still desired.
7. **Release/platform** — macOS release hardening, then Windows host work.

## Deferred by decision

- full IDE, terminal, PTY, debugger, LSP, autocomplete, arbitrary commands;
- provider/OAuth/account registry and cloud execution;
- embedded workers, sidecar orchestration, simultaneous runtimes, and worktree mutation;
- project-wide Sources & Outputs registry before its native identity/provenance contract;
- Windows implementation before macOS contract/runtime/layout stability;
- packaging claims that rely only on preview or structural bundle checks.

For exact scope, acceptance criteria, module seams, and evidence requirements, use the master plan.
