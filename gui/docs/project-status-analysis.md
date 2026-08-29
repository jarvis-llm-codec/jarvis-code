# Jarvis Code Desktop - Project Status Analysis (historical snapshot)

> **Historical snapshot, not current authority.** This generated analysis is
> retained as point-in-time evidence. Use [`CURRENT_ARCHITECTURE.md`](CURRENT_ARCHITECTURE.md)
> and [`CURRENT_IMPLEMENTATION_STATUS.md`](CURRENT_IMPLEMENTATION_STATUS.md)
> for current decisions and implementation status.

Generated 2026-07-22 from branch main at commit 712cb3e. This report is an agent-oriented snapshot of implementation, architecture, safety boundaries, verification, and next work.

## 1. EXECUTIVE SUMMARY

Jarvis Code Desktop is a macOS-first native control and review surface over the existing local Jarvis Code runtime. The product currently has 41/55 roadmap items complete (74.5%). The macOS vertical slice, persistence, Git review, artifact preview, approvals, model/effort controls, worktree visibility, busy prompt delivery, checkpoint recovery, and structured log export are implemented locally.

- Current main: 712cb3e. Host Contract: v10.
- CLI RPC coverage: 27/29 direct (93.1%); 2 planned; 0 unavailable.
- Current main includes retry, session stats, HTML export, fork/clone, last-assistant-text, command-catalog, and cycle-model capability slices; the full integration gate is green.
- The release boundary is a local, ad-hoc signed macOS test bundle; it is not yet a public production release.
- Windows is a sibling host project: WinUI 3 + C#/.NET + WebView2, reusing the React renderer, versioned Host Contract, and runtime model. It is not an automatic macOS port.
## 2. PRODUCT PURPOSE AND UX CONTRACT

The desktop app makes project scope, model/runtime state, streamed work, tool activity, results, and durable memory visible without creating a second agent engine. The primary loop is project -> prompt -> progress -> result -> review/continue.

- Product personality: focused, inspectable, trustworthy; calm under load and technically exact.
- Design direction: quiet control room; graphite surfaces, restrained Jarvis orange, contextual inspector, timeline-first flow, and progressive disclosure.
- Explicit anti-goals: generic IDE clone, generic AI chat wrapper, permanent expert cockpit, fake runtime surfaces, Electron-like bulk, glossy glass, gradients, and decorative motion.
- Accessibility target: WCAG 2.2 AA, keyboard-complete primary loop, 200% zoom, visible focus, semantic status announcements, reduced motion, and no color-only state.
## 3. CURRENT IMPLEMENTATION

Renderer: React 19 + TypeScript + Vite + Astryx through the local design-system wrapper. The application shell includes project/thread navigation, task timeline, sticky composer, contextual inspector, review, artifact, worktree, session settings, runtime diagnostics, and preview bridge.

- Runtime: supervised jarvis --mode rpc subprocess using newline-delimited JSON, ordered session bootstrap, streaming events, prompt/abort, extension responses, model/effort mutations, queue delivery, recovery, and log export.
- Native macOS host: AppKit + WKWebView, native project picker, security-scoped bookmarks, WorkspaceStore, RuntimeSupervisor, GitReviewService, ArtifactPreviewService, and read-only GitWorktreeService.
- Safety: native ownership of filesystem paths, project/thread relationships, process lifecycle, Git operations, artifact IDs, approvals, and runtime settings. Renderer commands carry IDs and validated contract payloads.
- Quality: reducer, queue, settings, review, artifact, worktree, bridge, session, validator, and application interaction tests plus native contract probes.
Repository scale at report time: 49 TypeScript/TSX files under src, 20 Swift files under macos, 22 renderer test files, and 24 Markdown files under docs.

## 4. ARCHITECTURE AND TRUST BOUNDARY

The renderer is a replaceable client of a versioned native Host Contract. Every command and event is scoped by contractVersion; the current renderer source of truth is src/contracts/host-contract.ts and the native counterpart is macos/Sources/JarvisCodeApp/HostContracts.swift.

- Native host selects and authorizes the project/thread; the renderer never supplies arbitrary filesystem authority or process commands.
- Runtime events preserve launch-time projectPath and opaque threadId so late events cannot contaminate another selection.
- Git review invokes /usr/bin/git with argument arrays, selected-root containment, bounded output, NUL parsing, full-state fingerprints, and exact-path native Revert.
- Artifact preview derives from the selected Git snapshot, uses opaque IDs, revalidates freshness, bounds payloads, rejects traversal/symlinks, escapes text, and keeps PDF/unsupported content metadata-only.
- Approval policy is native and thread-scoped: Manual forwards, Auto approves confirm only, Skip safely declines/cancels; automatic decisions remain auditable.
- Runtime settings are current-session capabilities, not duplicated app preferences; mutation acknowledgement follows authoritative refresh.
## 5. CAPABILITY MATRIX

The checked-in matrix is generated evidence from the exact RPC source, Host Contract, and RuntimeSupervisor inputs. It contains 29 RPC commands and Host Contract v10.

- Direct: prompt, steer, follow_up, abort, new_session, get_state, set_model, cycle_model, get_available_models, set_thinking_level, cycle_thinking_level, set_steering_mode, compact, set_auto_retry, abort_retry, bash, abort_bash, get_session_stats, export_html, switch_session, fork, clone, get_fork_messages, get_last_assistant_text, set_session_name, get_messages, get_commands.
- Planned: set_follow_up_mode, set_auto_compaction.
Interpretation: direct means a concrete host command and native runtime write exist; planned means the runtime command exists but no direct GUI control is implemented. The matrix is evidence, not a replacement for the roadmap.

## 6. ROADMAP STATE

- Milestones 0-3: complete and locally verifiable.
- Milestone 4: partial; current artifact preview works, but runtime-derived provenance/history and active HTML/SVG sandbox remain.
- Milestone 5: core control/orchestration slices are implemented and locally verifiable; simultaneous runtimes and worktree lifecycle remain deferred.
- Milestone 6: not started; Developer ID, notarization, distribution, updates/rollback, accessibility audit, performance, privacy copy remain.
- Milestone 7: direction and macOS-verifiable fixtures exist; Windows solution, bridge, native services, WebView2/MSIX/signing, and parity measurements remain.
- Deferred: cloud execution, mobile supervisory client, plugin marketplace, scheduled automations, and multi-window workspace.
## 7. VERIFIED EVIDENCE

- Main gate on 2026-07-22 after cycle-thinking-level and steering-mode integration: npm run check passed with Vitest 156/156, capability matrix 6/6, typecheck, ESLint, production build, native probe, and Swift build.
- Historical packaging gate: npm run macos:package, npm run macos:verify-bundle, and deep strict codesign verification passed.
- The bundle emits an existing approximately 598 KB chunk-size warning; this is a performance follow-up, not a failed gate.
- Capability evidence: the generated matrix passed its 6/6 checks and records 27/29 direct mappings, including get_commands, cycle_model, cycle_thinking_level, and set_steering_mode.
- Windows-only checks are not claimed on macOS: WinUI compilation, WebView2 runtime behavior, MSIX install, signing, launch, and Windows path semantics require a Windows machine.
## 8. RISKS AND NEXT EXECUTION ORDER

- P0: keep the full integration gate green after each capability slice; current main is verified.
- P1: implement the three remaining CLI settings/control capabilities in isolated test-first slices.
- P1: define native worker/worktree lifecycle and simultaneous runtime ownership before adding renderer controls; keep renderer host-backed.
- P1: implement artifact provenance and HTML/SVG preview only behind a native trust boundary and sandbox policy.
- P2: add PTY/editor/files only as separate contracts with native process/filesystem authority; do not turn the shell into an IDE clone.
- P2: complete macOS release hardening, then build a Windows WinUI 3/WebView2 sibling host against the same contract fixtures.
## 9. AGENT OPERATING RULES

- Read JARVIS.md, ROADMAP.md, docs/architecture.md, and docs/implementation-status.md before changing architecture or safety boundaries.
- Preserve native authority and versioned contract semantics; never let renderer-composed paths, shell commands, artifact content, or credentials cross the trust boundary.
- Use isolated feature worktrees for independent slices; integrate serially and verify after each merge.
- Keep Vitest discovery rooted to src/**/*.test.{ts,tsx}; never collect sibling .worktrees tests from the repository root.
- For each code slice: test first where behavior changes, focused check, git diff --check, full npm run check, and package/bundle checks when native/package code changes.
- Do not claim Windows validation from macOS. Record Windows-only prerequisites and the exact machine-side checks instead.
## 10. KEY FILE MAP

- Renderer shell: src/app/App.tsx; task state: src/features/task/; bridge: src/platform/native-bridge.ts; contract: src/contracts/host-contract.ts and validators.ts.
- Native host: macos/Sources/JarvisCodeApp/RuntimeSupervisor.swift, NativeHostController.swift, HostContracts.swift, WorkspaceStore-related files, GitReviewService.swift, ArtifactPreviewService.swift.
- Evidence and checks: docs/capabilities/cli-rpc-to-gui.json, scripts/generate-capability-matrix.mjs, scripts/verify-native-contracts.sh, scripts/build-macos-app.sh, scripts/verify-macos-bundle.sh.
- Current capability evidence: docs/capabilities/cli-rpc-to-gui.json, generated by scripts/generate-capability-matrix.mjs from the RPC, Host Contract, and RuntimeSupervisor sources.
## APPENDIX: WORKTREE SNAPSHOT

Git status captured while generating this report:

-  M JARVIS.md
- ?? .jarvis-map/
- ?? .superpowers/
This report is a point-in-time analysis. Regenerate it after integration or a major verification gate with: npm run report:pdf.
