# Jarvis Code Product Master Plan

**Status:** Active canonical rebuild plan — from-scratch Jarvis shell (Astryx neutral tokens) implemented through UI-0…UI-4 static gates; real host/runtime acceptance remains open
**Reviewed:** 2026-08-18
**Repository:** `/Users/andrewkim/jarvis_workspace/jarvis-code-gui-astryx`
**Product:** Jarvis Code Desktop, macOS-first native control and review surface for the existing Jarvis runtime

> This is the single product and rebuild authority for the repository. It replaces the competing UI, adaptive-shell, Orca-workspace, and deep-research plans listed in [Document disposition](#12-document-disposition). Those documents remain available for provenance and evidence; they are not independent implementation instructions.

## 0. Executive decision

The current product needs a bounded rebuild of its renderer composition and a separate recovery of the native-host/runtime proof. The failure is not one CSS defect. The repository has allowed a temporary vertical slice, an adaptive-shell concept, and a broad IDE-like proposal to all behave as if they were the final product.

The rebuild therefore follows five non-negotiable decisions:

1. **Reset the renderer composition, not the product authority.** React screen composition, layout, navigation, and presentation state may be replaced. Native project access, runtime supervision, security boundaries, persistence, Git authority, artifact safety, and the versioned Host Contract are preserved until fresh evidence proves a specific module is wrong.
2. **Prove the real host before calling the UI integrated.** A Vite preview bridge may support renderer development, but it cannot satisfy runtime acceptance. The packaged Finder-launched app must discover the configured Jarvis CLI, receive `host.ready`, start the real runtime, complete a real prompt, stream an event, and stop or recover safely.
3. **Make the layout evidence-led.** The visual baseline is the Astryx **neutral theme tokens** under a from-scratch, Jarvis-owned shell (see [`DESIGN.md`](../DESIGN.md) and [`docs/UI_BUILD_PLAN.md`](UI_BUILD_PLAN.md)). Project/thread scope, Conversation, Settings return, and Worktree contextual identity are product invariants; the shell composition is owned by the UI build plan, not by any stock template. The prior "Astryx Stock single baseline / 2+1 Inspector hypothesis / stock comparison route" is retired.
4. **Do not render capability theatre.** Explorer, file editing, Sources & Outputs, Worktree Chat, provider accounts, test execution, and arbitrary commands require typed host contracts that do not currently exist in the required form. They are separate capability phases, not implied by a visual template.
5. **Use hard evidence states.** “Implemented”, “tests pass”, “packaged”, “runtime verified”, “visually verified”, and “user accepted” are different claims. No document may collapse them into “complete”.

The immediate codebase remains an intentionally dirty rebuild checkout with deleted legacy screen files and new Astryx renderer files. Fresh static checks, preview visual checks, and replacement bundle evidence now exist, while the real Finder-launched host/runtime gate and some accessibility/visual states remain open. No destructive reset is authorized by this plan; the current diff must be preserved as evidence and deliberately replaced only within the approved bounded reset.

## 1. Authority and status model

### 1.1 Decision authority

Use this order for decisions, with the scope noted in the table:

| Rank | Authority | What it decides | What it cannot decide |
|---|---|---|---|
| 1 | This file, `docs/PRODUCT_MASTER_PLAN.md` | Product scope, canonical information architecture, phase gates, acceptance criteria, disposition of older plans | Wire formats that are not reflected in the Host Contract |
| 2 | `src/contracts/host-contract.ts` plus matching Swift contract validation | Renderer/native command and event shape, identity, scope, validation, errors, ordering | Product visual hierarchy or unsupported future features |
| 3 | `docs/CURRENT_ARCHITECTURE.md` | Current module ownership, seams, adapters, and runtime topology | Whether a proposed product feature is approved |
| 4 | `docs/CURRENT_IMPLEMENTATION_STATUS.md` | What this checkout actually implements and what fresh verification proves | Product promises or historical completion claims |
| 5 | `docs/DESIGN_SYSTEM.md` | Tokens and Astryx wrapper implementation rules | Runtime authority, data scope, or product capability |
| 6 | `PRODUCT.md` and `DESIGN.md` | Short product and visual briefs, constrained by this plan | An alternative roadmap or a conflicting shell layout |
| 7 | `docs/rebuild-evidence/` | Immutable-ish command and visual evidence records | New decisions or approval to ship |
| 8 | Dated plans/specs, `.omx/`, `.superpowers/`, generated reports | Historical context, rationale, and prior experiments | Current implementation instructions unless explicitly promoted here |

When sources disagree, the higher-ranked source wins only within its stated scope. A passing unit test cannot override a product acceptance failure; a design frame cannot create an unbacked host command.

### 1.2 Status vocabulary

Every roadmap item and verification report must use one or more of these states:

- **Proposed:** discussed but not selected.
- **Decided:** selected for a phase; implementation may begin only when prerequisites are met.
- **Implemented:** code exists, but no verification claim is implied.
- **Static verified:** typecheck, lint, unit/integration tests, or contract probes pass.
- **Packaged:** a bundle was assembled and structurally checked.
- **Runtime verified:** the packaged app exercised the real native host and real Jarvis runtime path.
- **Visual verified:** the intended screen states were inspected at the required viewports and interaction states.
- **User accepted:** the user confirmed that the product behavior and visual direction meet the requested target.
- **Superseded:** retained for history, but no longer executable as a plan.
- **Blocked:** a prerequisite or evidence gate is open; do not silently move the item forward.

The word **complete** may be used only when the item has all required states for its phase, including runtime and visual evidence where applicable. “Tests pass” alone is never a completion claim for a native UI feature.

## 2. Product definition

### 2.1 North star

Jarvis Code Desktop is a quiet native control and review surface for supervised local AI coding work. It lets a developer select a project, choose or resume a thread, give Jarvis a task, observe real progress, review consequential changes, and continue from durable runtime state without needing terminal knowledge.

Jarvis CLI/JLC remains the agent/runtime engine. The app is not a second agent, a generic chat wrapper, or a fake IDE.

### 2.2 Primary loop

```text
launch
  → select or restore project
  → select or create thread
  → confirm native host/runtime readiness
  → submit prompt
  → observe attributable streamed work
  → respond to an approval/input request when required
  → inspect result, review, artifact, or runtime state
  → continue, retry, stop, or recover
```

The loop must work with a real Finder-launched macOS app. A browser preview may demonstrate presentation state only.

### 2.3 Product principles

1. **Scope before action:** project and thread scope are visible before a prompt or privileged action.
2. **Show real work:** timeline, tool activity, approvals, errors, and results are sourced from native/runtime state.
3. **Progressive expertise:** the default surface is calm; deeper runtime, source-control, and worktree details are available without turning the default into an expert cockpit.
4. **One runtime, many surfaces:** the GUI, CLI, and later Windows host use the same Jarvis runtime model; the renderer never becomes the runtime authority.
5. **Review at consequence:** destructive or consequential actions are explicit, attributable, and bounded.
6. **Locality over cleverness:** a change, bug, or verification failure should be concentrated in one module and one seam whenever possible.

### 2.4 Anti-goals for this product

The following are not goals of the current rebuild:

- a full IDE, terminal, PTY, debugger, LSP, autocomplete, project-wide refactoring, or arbitrary command runner;
- a cloud execution or provider marketplace surface;
- a renderer-owned memory/context system;
- a permanent four-column cockpit containing every log, hook, worker, model, and memory control;
- copying another product’s source, assets, strings, or visual implementation without provenance;
- controls that imply a capability the current host contract cannot execute;
- Windows implementation during the macOS rebuild.

## 3. Canonical UX and information architecture

This section fixes product navigation invariants. The visual baseline is the Astryx neutral **theme tokens** under a from-scratch Jarvis shell. The project/thread rail, Conversation route, Settings return context, and Worktree contextual identity are mandatory; the shell composition is owned by [`docs/UI_BUILD_PLAN.md`](UI_BUILD_PLAN.md), not by a stock template.

### 3.1 Candidate desktop composition

```text
┌──────────────────┬──────────────────────────────────────┬──────────────────────┐
│ Project / Thread │ Central work surface                  │ Contextual detail    │
│ rail             │ Conversation and contract-backed     │ optional candidate    │
│                  │ surfaces; composer when supported     │ after stock review   │
└──────────────────┴──────────────────────────────────────┴──────────────────────┘
```

- **Left Thread rail:** current project, project switch/add, recent threads, new thread, and persistent Settings entry.
- **Central work surface:** conversation is the default; contextual work tabs are opened only when their native identity is valid.
- **Contextual detail / Inspector:** the from-scratch shell places a right-side icon-tab Inspector (Runtime / Worktree / Review / Source Control). Its mode is explicit and stable, and it collapses when there is no active session.
- **Header/status:** project and thread scope, runtime state, model/effort summary where authoritative, and clear recovery/error state.
- **Composer:** visible only on Conversation and a future native-backed Worktree Chat surface; one dominant send/stop action and explicit attachment/context state.

Target desktop dimensions are evidence targets rather than pixel laws. The replacement must flex without clipping, concatenating labels, or exposing browser-default controls. Do not preserve the old 240–280px/336–376px shell measurements without a stock-baseline review.

### 3.2 Inspector modes

The target Inspector has exactly four explicit modes:

1. **Explorer:** native-authorized project/worktree file navigation. This mode remains unavailable until its typed directory/file contract exists; an unavailable state is acceptable, a fake file tree is not.
2. **Worktree:** read-only worktree topology, branch/commit/status, selected path, and native-proven runtime ownership. It may open a Worktree Chat only when a typed relationship exists.
3. **Source Control:** bounded Git status/diff/review actions backed by existing native Git contracts.
4. **Runtime:** process status, model/effort, queues, diagnostics, session statistics, and recoverable runtime actions backed by Host Contract.

Sources and Outputs is a contextual section, not a fifth Inspector mode. It is deferred until a native-authoritative source/output registry exists. Existing artifact previews may appear in the contextual review/artifact route without pretending that changed files are a complete source registry.

### 3.3 Central tabs and global surfaces

The tab registry is presentation state. It never becomes a second project/thread/file authority.

| Surface | Rule | Phase |
|---|---|---|
| Conversation | Native-backed thread view; selected by default after thread selection | Core rebuild |
| Worktree Chat | Only for a native-proven project/thread/worktree relationship; never a terminal | Contract expansion |
| File | Native-authorized file identity and revision; dirty state must be recoverable | Contract expansion |
| Sources & Outputs | Project-wide index only after source/output contract | Contract expansion |
| Review | Contextual Source Control/diff surface, not a permanent utility tab | Existing capability reintegration |
| Artifact | Contextual bounded preview/reveal route, not a permanent utility tab | Existing capability reintegration |
| Settings | Persistent global action; dedicated surface/overlay, not a work tab | Core navigation; feature depth staged |

The old `Review`, `Artifacts`, and `Worktrees` permanent utility tabs are removed from the target tab bar. That does **not** delete review, artifact, or read-only worktree behavior. Those capabilities move into the contextual Inspector and central surfaces described above.

### 3.4 Navigation invariants

These invariants directly address the reported Settings → Worktree failure:

- Opening Settings stores a bounded return context: project ID, thread ID, active central tab ID, Inspector open state, Inspector mode, and scroll/focus restoration token where safe.
- Closing Settings or choosing Back returns to that exact still-valid context. It does not recreate a thread, switch project, reset the worktree selection, or default the Inspector to another mode.
- If the return context is stale or unavailable, the app returns to the selected project’s Conversation tab with an explicit recoverable notice; it never silently selects another project/thread.
- Opening Worktree context changes presentation only. It does not replace the global selected project or selected conversation thread.
- A tab identity is an opaque tuple such as `projectId + threadId + worktreeId + fileId`; a displayed path or title is never an authority key.
- Reopening an existing identity activates the existing tab rather than creating a duplicate.
- Closing a tab closes presentation state only. It does not delete a thread, file, worktree, artifact, source, or runtime session.
- Inspector mode is explicit and stable across central-tab changes and runtime events.
- Narrow layouts collapse rails into reversible sheets; the same route invariants apply.

### 3.5 Visual authority

The visual target is the **Astryx neutral theme tokens under a from-scratch Jarvis shell** as defined in [`DESIGN.md`](../DESIGN.md) and [`docs/DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md):

- pinned `@astryxdesign/core@0.1.4` and `@astryxdesign/theme-neutral@0.1.4`;
- stock reset, base, neutral theme, and accessible primitives before any product layout;
- Jarvis-specific styling limited to native scope, runtime semantics, accessibility, and the minimum brand treatment proven necessary after baseline review;
- no competing Quiet Control Room token system, decorative gradients, glossy glass, fake controls, or unexplained hard-coded styling;
- empty, loading, unavailable, error, approval, busy, stopped, and recovery states validated through actual renderer screenshots.

Pencil or other visual references remain acceptance artifacts for hierarchy and state composition. They do not authorize a new command, file access path, runtime action, provider integration, or credential flow.

The uploaded audio-plugin sample is an architecture reference only. It contributes the separation of semantic UI from high-density SVG/Canvas data rendering and the discipline of ordered visual layers. It does not define Jarvis navigation or UX and must not introduce plugin window proportions, EQ/spectrum controls, knobs, meters, presets, neon/glass styling, hover-only interactions, graph-first navigation, or invented runtime metrics. The first renderer remains Astryx-based and conversation-first; an optional visualization seam is deferred until a real Host Contract data source justifies it.

## 4. Versioned scope

### 4.1 Rebuild V1 — executable now after the gates

V1 is the smallest product that can be judged as Jarvis Code rather than a static shell:

- macOS AppKit + WKWebView host;
- native project selection, security-scoped access, project/thread persistence, and opaque identity;
- Conversation tab with real prompt, streamed progress, tool activity, approval/input handling, result, stop, retry, and interrupted-session recovery;
- actual packaged-app host readiness and real Jarvis runtime discovery/start/ready/prompt/stream/stop proof;
- Settings entry and deterministic return-to-context behavior for the settings supported by the current native contract;
- contextual Runtime, Worktree (read-only), Source Control, review, and bounded Artifact routes where existing contracts already support them;
- from-scratch Jarvis shell on Astryx neutral tokens through a thin `src/design-system/` seam; the shell composition is owned by [`docs/UI_BUILD_PLAN.md`](UI_BUILD_PLAN.md);
- preview bridge strictly development-only and incapable of satisfying runtime acceptance;
- keyboard, focus, reduced-motion, narrow-width, loading, unavailable, and error behavior for the above.

V1 does not include a fake Explorer, editor, Sources & Outputs registry, Worktree Chat without identity, provider account management, command execution, or worker orchestration.

### 4.2 V1.5 — existing capability reintegration

After V1 host and shell gates pass, reintroduce and visually relocate existing native-backed capabilities one at a time:

- review list/diff/reviewed/revert behavior in Source Control and file/diff context;
- artifact metadata, bounded preview, provenance, Open, and Reveal in contextual output routes;
- read-only worktree discovery in Worktree Inspector;
- approval policy, model/effort, queues, checkpoints, stats, and exports in the correct Conversation/Runtime/Settings surfaces.

Each slice must retain its native safety tests and receive a fresh renderer interaction test. A capability is not “reintroduced” merely because its reducer still exists.

### 4.3 V2 — explicit Host Contract expansion

The following are separate contract-first projects, not renderer-only work:

- Explorer directory listing, file identity, bounded loading, revision tokens, and atomic save;
- basic text-file editor with dirty-buffer recovery, if the user still wants it after V1 visual validation;
- typed attachment/reference payloads that are actually transmitted to Jarvis/JLC;
- native-authoritative Sources & Outputs identity, scope, provenance, list/refresh/load, search, and routing;
- native Worktree Chat association and lifecycle;
- any bounded test/format/validate execution contract, including cancellation and output limits.

No V2 feature starts from a template page. It starts with an interface definition, invariants, errors, ordering, limits, native adapter, validator tests, and a real-host probe.

### 4.4 V3 and separate programs

These remain explicitly outside the current rebuild:

- provider registry, OS Keychain account flows, OAuth/API-key/local-auth status, and project provider activation;
- embedded worker/sidecar orchestration, simultaneous runtimes, worker history, and worktree mutation;
- Full IDE mode, language services, debugger, terminal, arbitrary/user-authored commands, project indexing, and code intelligence;
- Windows WinUI 3 + C#/.NET + WebView2 host and packaging;
- cloud execution, mobile supervisory client, plugin marketplace, scheduled automations, and multi-window workspace.

The 2026-07-15 embedded-worker requirements document is treated as a separate future program. It must not enlarge the macOS core rebuild by implication.

## 5. Host, runtime, and contract truth

### 5.1 Required production path

The production path is:

```text
Finder launch
  → AppKit creates WKWebView
  → renderer loads through the native bridge
  → native emits host.ready
  → native resolves configured Jarvis executable
  → RuntimeSupervisor launches the selected project/thread runtime
  → ordered session restore and hydration completes
  → runtime.ready/status is emitted
  → real prompt / stream / extension response / stop is exercised
```

The preview bridge is a separate adapter for browser development. Production must fail visibly if the native bridge is missing; it may not silently fall back to simulated runtime success.

### 5.2 Runtime discovery decision

Runtime discovery is a release blocker until verified in the Finder environment. The resolution order must be explicit in diagnostics and tests:

1. an intentionally configured `JARVIS_RUNTIME` executable or launch specification;
2. the supported per-user Jarvis installation path;
3. a fixed executable lookup with a captured environment suitable for Finder launch;
4. a fail-closed diagnostic that tells the user what was searched and how to configure it.

The app must not claim “runtime ready” because the process object was created. It must prove executable discovery, process launch, ordered session bootstrap, and a real response.

### 5.3 Contract rules

- Renderer commands carry version, command ID, and opaque native scope.
- Native resolves paths, bookmarks, project/thread relationships, process ownership, Git authority, artifacts, and credentials.
- Validation failures become visible, command-correlated errors; malformed inbound events never disappear silently.
- Unknown runtime events remain bounded diagnostics rather than being mistaken for successful feature state.
- Attachments, source references, provider selections, file writes, tests, and worker actions are absent or explicitly unavailable until typed contracts exist.
- Contract changes require synchronized TypeScript and Swift definitions, validator tests, native probes, and a scope/ordering/error note in the master plan or a linked capability record.

### 5.4 Known open contract mismatches

These are not documentation polish items; they are implementation blockers to track:

- thinking-level vocabulary differs between TypeScript/Swift declarations and validator acceptance;
- command parser/preview/native support is not aligned for every compact/bash/compaction action;
- the runtime launcher has Finder-environment risk;
- the current UI can display attachment chips without transmitting a typed prompt payload;
- WorktreeSummary is read-only and does not prove an independent Worktree Chat lifecycle;
- artifact provenance is not a complete Sources & Outputs registry;
- Explorer/file/editor/test execution contracts are absent or incomplete.

Until each mismatch is closed, the UI must expose only the supported state and a precise unavailable/recovery explanation.

## 6. Architecture plan: modules, interfaces, seams, and locality

The rebuild is organized around modules rather than screen names. A module owns an interface and an implementation. Its interface includes types, invariants, ordering, errors, configuration, and relevant performance limits. A seam is a place where behavior can change without editing the caller. An adapter is the concrete implementation behind that seam. Locality means a feature’s code, bug, and verification stay concentrated.

### 6.1 Target module map

| Module | Interface / invariant | Adapter or seam | Locality goal |
|---|---|---|---|
| `HostBridge` | Versioned commands/events, timeout/error correlation, opaque scope, no renderer paths | Native WKWebView adapter and development preview adapter | Bridge failures stay in bridge/contract tests |
| `WorkspaceAuthority` | Native project/thread IDs, selected scope, persistence, stale-scope rejection | `WorkspaceStore` + native host adapter | Selection/persistence bugs do not leak into presentation |
| `RuntimeAuthority` | Ordered launch, session restore, ready semantics, process identity, stop/recovery | `RuntimeSupervisor` + launcher seam | CLI/runtime failures are diagnosable without editing React layout |
| `ReviewAuthority` | Selected-repository scope, bounded Git status/diff, exact-path revert safety | `GitReviewService` | Git safety remains native and independently probeable |
| `ArtifactAuthority` | Opaque IDs, freshness, bounded payloads, non-executing preview | `ArtifactPreviewService` | Preview cannot become a renderer file browser |
| `ShellNavigation` | Route/context transitions, Settings return context, tab identity | React presentation adapter | Navigation bugs are tested without runtime process tests |
| `ConversationFeature` | Timeline ordering, prompt gating, busy/stop/recovery semantics | Reducer + view adapter | Conversation behavior remains separate from shell chrome |
| `InspectorFeature` | Explicit mode, independent collapse, scoped data, no automatic mode switching | Mode-specific view adapters | Inspector mode bugs stay within their mode/selector |
| `DesignSystem` | Jarvis semantic tokens and Astryx wrapper API | `src/design-system/` adapters | Astryx churn does not spread into product modules |

### 6.2 Renderer decomposition rule

`App.tsx` may coordinate application state, but it may not become the implementation of runtime, navigation, settings, inspector, review, artifact, and worktree behavior simultaneously. The next decomposition follows behavior seams:

- `AppOrchestrator`: bridge subscription, selected scope, top-level route, feature composition;
- `ShellNavigation`: thread rail, central tab registry, Settings return context, responsive layout state;
- `ConversationWorkspace`: timeline, composer, runtime status, approval/recovery affordances;
- `ContextualInspector`: explicit mode shell and mode adapters;
- capability views: review, artifact, worktree, runtime, and later Explorer/file/source modules;
- selectors and reducers: authoritative feature state, never duplicated in the shell;
- `HostBridge` adapter: no feature view may call `window` or native message transport directly.

The deletion test is mandatory: if a screen is removed, native authority, contract validation, and unrelated feature reducers must still compile and test. If deleting a visual module deletes a runtime invariant, the boundary is wrong.

### 6.3 Native decomposition rule

`NativeHostController` is the AppKit/WKWebView adapter and lifecycle coordinator. It should route to focused modules rather than accumulate new feature logic. The runtime, workspace, Git, artifact, and contract-validation modules own their behavior. Extraction is justified when it increases locality and gives a module a testable interface; mechanical file splitting without a seam is not a goal.

### 6.4 Interface-first feature rule

Before adding a visible feature, write down:

1. user-visible state and empty/error/unavailable states;
2. native identity and scope;
3. commands/events and ordering;
4. payload and resource limits;
5. failure and recovery behavior;
6. native adapter and renderer adapter;
7. static, native-probe, packaged-runtime, and visual acceptance evidence.

One adapter is a hypothetical seam. Two independently useful adapters — the native adapter and the preview/probe adapter — make the seam real and testable.

## 7. Rebuild phases and hard gates

### Phase 0 — Authority and baseline freeze

**Purpose:** stop plan drift and preserve evidence before another rewrite.

- land this master plan and document disposition banners;
- record the current dirty worktree, deleted renderer files, untracked replacement files, and current package state;
- classify current code as preserve, adapt, replace, or deferred;
- freeze a renderer behavior manifest and a native/contract capability manifest;
- do not reset, delete, or package merely to make the tree look clean.

**Exit gate:** every current product claim points to one authority and one evidence state. The old “minimal vertical slice = final product” claim is removed.

### Phase 1 — Real host/runtime recovery

**Purpose:** determine whether the Jarvis CLI/native integration is actually sound before spending another cycle on UI polish.

- launch the packaged app from Finder in a clean environment;
- capture host.ready, native diagnostics, runtime discovery, process launch, ordered session restore, runtime ready, prompt, streamed event, stop, and recovery;
- exercise project/thread switching with late-event rejection;
- verify no preview bridge is active in the packaged path;
- record exact executable resolution and failure diagnostics.

**Hard gate:** if this fails, stop UI feature work and fix the smallest responsible host/runtime module. A static build or preview flow cannot waive this gate.

### Phase 2 — From-scratch Jarvis shell and visual proof

**Purpose:** build and judge the from-scratch Jarvis shell on Astryx neutral tokens, without carrying forward any prior shell, stock template, or custom token system.

- define the Jarvis semantic tokens (`--jc-*` aliases of Astryx neutral) and the custom icon set;
- build the Jarvis shell (workspace tab strip, hierarchical rail, conversation timeline + composer, icon-tab inspector, status bar) with real bridge/reducer state and no unsupported controls;
- validate project/thread scope, Settings return, Worktree contextual navigation, and inspector mode switching independently from visual styling;
- prove no-project, no-thread, loading, busy, error, recovery, narrow navigation, 200% zoom, and reduced-motion states;
- use exact viewport captures and interaction checks before reintroducing feature breadth.

**Hard gate:** the user accepts the from-scratch shell composition and the Settings → previous context → Worktree/Conversation return path. No feature breadth compensates for a rejected visual or navigation foundation.

### Phase 3 — Core conversation integration

**Purpose:** connect the accepted shell to the real host/runtime path.

- integrate HostBridge and actual workspace snapshots;
- implement thread selection/create and deterministic Settings return;
- implement real Conversation prompt/stream/approval/stop/recovery;
- remove any test that defines product correctness as the absence of `Review`, `Artifacts`, or `Worktrees`; tests must assert navigation and capability behavior instead;
- keep preview behavior explicitly marked development-only.

**Hard gate:** the packaged Finder flow completes the primary loop and preserves project/thread attribution.

### Phase 4 — Contextual existing capabilities

**Purpose:** restore value that already has native authority without recreating old screen composition.

Integrate one at a time: Runtime Inspector, Worktree read-only visibility, Source Control review, bounded Artifact preview, model/effort, approvals, queues, stats, exports, and recovery. Each capability gets a target-surface mapping, state tests, native probe evidence, and visual review.

**Hard gate:** no legacy utility-tab resurrection and no reducer-only “integration” claim.

### Phase 5 — Contract expansions

**Purpose:** add only the future features the user still wants after the core product is usable.

Each of Explorer/file/editor, attachments, Sources & Outputs, Worktree Chat, and bounded test/format execution is a separate mini-project with its own interface, adapter, capability matrix, and packaged-runtime probe. Provider accounts and workers remain separate programs unless explicitly promoted.

### Phase 6 — Release and platform expansion

- accessibility and long-running runtime review;
- performance/cold-start/memory evidence;
- Developer ID signing, notarization, DMG/ZIP, update/rollback policy;
- only then Windows host implementation against the stabilized shared contract.

## 8. Acceptance criteria

### 8.1 Product flows

The following flows must be executable and visually coherent:

1. launch with no project → add project → select project;
2. create/select thread → Conversation tab opens with visible project/thread scope;
3. start or resume real runtime → host/runtime readiness is truthful;
4. submit prompt → stream attributable progress → complete or show bounded failure;
5. respond to an approval/input request → response is auditable and scoped;
6. stop, retry, or recover an interrupted run without losing attribution;
7. open Settings → change a supported setting or inspect diagnostics → return to the exact prior context;
8. open Worktree/Source Control/Artifact context where native data exists → return to Conversation without changing global selection;
9. switch project/thread while events are in flight → stale events cannot contaminate the new selection;
10. use keyboard-only, narrow layout, 200% zoom, and reduced motion through the primary loop.

### 8.2 Visual criteria

- the accepted route is unmistakably the from-scratch Jarvis shell (Astryx neutral tokens) and conversation-first;
- any left rail, center, and contextual detail/Inspector regions have clear hierarchy and do not compete equally;
- Settings is a stable destination with a visible way back;
- Worktree is contextual and does not masquerade as a second global thread;
- labels, controls, and status never overlap, concatenate, or clip at the accepted viewports;
- no generic IDE chrome, fake terminal, decorative dashboard, or unsupported action is visible;
- the shell remains legible in empty, loading, busy, error, recovery, and unavailable states;
- focus, semantic labels, status announcements, and non-color state cues are present.

### 8.3 Host and contract criteria

- TypeScript and Swift contract definitions agree on version, command/event names, fields, scope, and accepted enums;
- invalid commands/events produce visible bounded diagnostics;
- real Finder-launched packaged flow proves `host.ready`, executable discovery, runtime readiness, real prompt/stream, and stop/recovery;
- renderer never supplies filesystem authority, arbitrary shell text, credentials, or unbounded memory/context payloads;
- project/thread/worktree/file/artifact relationships are validated by native opaque identity;
- capability evidence distinguishes preview, unit, native probe, packaged launch, real runtime, and visual verification.

### 8.4 Release criteria

The `.app` may be rebuilt only after the relevant shell, runtime, and product gates pass. Packaging evidence must include the exact source revision/diff, bundle verification, launch result, and any remaining user-visible gaps. Ad-hoc packaging is a local test artifact, not a release claim.

## 9. Verification protocol

### 9.1 Required command layers

Run and report separately:

```text
renderer:   npm test
            npm run typecheck
            npm run lint
            npm run build

contract:   npm run test:capability-matrix
            npm run macos:test

native:     npm run macos:build

package:    npm run macos:package
            npm run macos:verify-bundle

release:    only after the product and runtime gates above
```

The exact scripts may evolve, but a renamed command must preserve the same evidence layers. A failure caused by the environment, toolchain, or missing runtime must be reported as a gap, not silently omitted.

### 9.2 Visual evidence set

Every shell implementation gate records screenshots or equivalent inspected captures for:

- wide default with Conversation, working Composer, and the accepted contextual detail/Inspector state if the stock review selects it;
- no project, no thread, loading, busy, approval, error, recovery;
- Settings open and Settings return;
- Worktree context and return to Conversation;
- Inspector collapsed and both rails collapsed;
- narrow sheet layout;
- 200% zoom and reduced motion;
- representative review/artifact unavailable and ready states.

The visual record must be from the actual renderer under review. A repeated-tile tool artifact, a DOM-only assertion, or a screenshot of a different route is not visual proof.

### 9.3 Evidence record template

Each material phase adds a record under `docs/rebuild-evidence/` containing:

- source revision and dirty-worktree note;
- scope and acceptance criteria;
- commands, exact outcomes, and environment;
- packaged/Finder/runtime observations;
- visual states and viewport sizes;
- open gaps and explicit non-claims;
- the next gate and the owner module.

## 10. Immediate execution backlog

The first implementation pass after this document is the from-scratch Jarvis shell (Astryx neutral tokens), followed by evidence-gated capability reintegration:

1. **Freeze and classify:** record the current renderer/native manifest, behavior evidence, Astryx provenance, and approved deletion boundary.
2. **Rewrite visual authority:** make `DESIGN.md` and `docs/DESIGN_SYSTEM.md` describe the Astryx neutral tokens + from-scratch Jarvis shell direction; keep product invariants in this master plan and the phased build in [`UI_BUILD_PLAN.md`](UI_BUILD_PLAN.md).
3. **Replace the UI layer:** remove any prior `src/app` composition, stock template, and obsolete wrappers/tokens; preserve contracts, bridge, reducers, and native authority.
4. **Build the Jarvis shell:** implement the design-system tokens/icons, then the shell (tab strip, rail, conversation, icon-tab inspector, status bar) on real bridge/reducer state, validating Settings return and Worktree context without unsupported controls.
5. **Run the packaged host gate:** find the first failing edge in Finder launch → host.ready → runtime discovery → real prompt, and fix only that module.
6. **Replace false renderer tests:** test navigation, capability behavior, and opaque scoped identity rather than the absence of legacy labels.
7. **Reintroduce existing capabilities by seam:** Runtime, Worktree, Source Control, Artifact, and Settings depth one at a time, with the current Host Contract as the ceiling.
8. **Open a new contract plan only when needed:** Explorer/editor, attachments, Sources & Outputs, Worktree Chat, tests, providers, and workers cannot enter by template adoption alone.

The app may be packaged as a local test artifact after the renderer/static gates pass, as it was on 2026-08-18. Packaging is not runtime acceptance: backlog item 5 remains open until a clean Finder-launched flow proves native host readiness and a real Jarvis session. A passing preview build or process-liveness smoke is useful development evidence, not product completion.

### 10.1 Fresh execution checkpoint — 2026-08-18

- **Implemented (later superseded 2026-08-28):** the earlier Astryx Stock adapter
  and `?theme=astryx-stock` reference route were replaced by the from-scratch
  Jarvis shell (workspace tab strip, hierarchical rail, conversation, icon-tab
  inspector, status bar) with `--jc-*` tokens and a custom icon set, plus the
  renderer controller seam at `src/app/renderer/use-renderer-controller.ts`.
- **Static verified:** `npm run check` passed with 94 tests, capability matrix
  6/6, typecheck, lint, production/WKWebView renderer verification, native
  contract probe, and Swift build.
- **Visual preview verified:** Stock and product Conversation states were
  inspected at `1180×760`, `760×540`, and `390×844`; preview Settings, Worktree,
  ready, streaming, tool, stopped, and return-context flows were exercised.
- **Packaged:** the exact `/Users/andrewkim/jarvis_workspace/jarvis-code-gui-astryx/artifacts/Jarvis Code.app`
  target was replaced, ad-hoc signed, structurally verified, and launched to a
  live packaged process.
- **Still open:** native `host.ready`, Finder-environment runtime discovery,
  real prompt/stream/stop/recovery, native Settings/Worktree snapshots, native
  screenshots, 200% zoom/reduced-motion/accessibility review, and a real data
  source before optional visualization implementation.

See [`rebuild-evidence/2026-08-18-astryx-renderer-execution.md`](rebuild-evidence/2026-08-18-astryx-renderer-execution.md)
for exact command results and non-claims.

## 11. Decision register

The following decisions are closed for the current rebuild:

| Decision | Resolution |
|---|---|
| Rewrite renderer or incrementally polish it? | Replace the renderer composition and visual system at a bounded seam; preserve native/runtime authority. |
| Is the target a generic IDE? | No. It is a conversation-first native control/review surface. |
| Is Inspector removed? | No. The from-scratch shell has a right-side icon-tab Inspector (Runtime / Worktree / Review / Source Control) with explicit, stable modes. |
| Are Review/Artifacts/Worktrees permanent central tabs? | No. They map to contextual Source Control, Artifact, and Worktree surfaces. |
| Is Settings a central work tab? | No. It is a persistent global surface with deterministic return context. |
| Does Worktree switch the global thread/project? | No. It is scoped presentation context; native identity remains authoritative. |
| Can a visual template add a feature? | No. A typed host contract and adapter are prerequisites. |
| Is preview runtime evidence enough? | No. Packaged Finder-launched real-runtime evidence is required. |
| Are editor/provider/worker features in V1? | No. They are contract expansion or separate future programs. |
| Is the shell composition fixed? | The shell is designed from scratch and owned by `docs/UI_BUILD_PLAN.md`. Project/thread scope, Conversation, Settings return, and Worktree context are fixed invariants; the prior "2+1 is the target" hypothesis is retired. |
| Is Astryx the visual baseline? | Astryx neutral is the **token source** (`@astryxdesign/core@0.1.4`, `@astryxdesign/theme-neutral@0.1.4`, pinned) under a from-scratch Jarvis shell. Stock template composition and the stock comparison route are retired; Jarvis overrides require a documented semantic, accessibility, or product reason. |
| Should old plans be deleted? | No. Mark them superseded and retain them for provenance unless a later archival migration is explicitly requested. |

The following are intentionally **not** open blockers for V1 because they are deferred: exact Monaco choice, provider registry schema, Sources & Outputs management actions, Worktree Chat lifecycle, dirty-buffer persistence format, custom test command policy, worker concurrency, and Windows host details.

## 12. Document disposition

| Document | New role |
|---|---|
| `PRODUCT.md` | Short product brief; defers scope and phase decisions to this plan. |
| `DESIGN.md` | Product-level visual brief; `docs/DESIGN_SYSTEM.md` remains token/wrapper authority. Layout language must agree with Section 3 here. |
| `ROADMAP.md` | High-level index only; no independent completion claims. |
| `README.md` | Developer entry point and command guide; links to this plan and states current verification limits. |
| `docs/README.md` | Documentation router and authority rules. |
| `docs/CURRENT_ARCHITECTURE.md` | Current module/runtime topology and seams. |
| `docs/CURRENT_IMPLEMENTATION_STATUS.md` | Current checkout inventory with evidence states; never a product promise. |
| `docs/architecture.md` | Historical architecture snapshot; retained for provenance. |
| `docs/implementation-status.md` | Historical status snapshot; retained for provenance. |
| `docs/project-status-analysis.md` | Historical generated analysis; evidence only. |
| `docs/plans/2026-08-17-deep-research-rebuild-plan.md` | **Removed 2026-08-17**; research findings were consolidated here. |
| `.omx/plans/ui-rebuild-2026-07-24.md` | **Removed 2026-08-17**; useful requirements were classified as V2/V3 or rejected here. |
| `docs/superpowers/specs/2026-08-15-conversation-first-adaptive-shell-design.md` | **Removed 2026-08-17**; target layout and unresolved decisions were consolidated here. |
| `docs/superpowers/plans/2026-08-15-adaptive-shell-foundation.md` | **Removed 2026-08-17**; the implementation sequence was replaced by the gated phases here. |
| `docs/superpowers/specs/2026-07-14-orca-workspace-tabs-design.md` | **Removed 2026-08-17**; only the permitted high-level workspace concepts remain here. |
| `docs/requirements/ooo/2026-07-15-embedded-worker-workspaces.md` | Separate future worker/sidecar program. |
| `docs/rebuild-evidence/*` | Evidence records, not plans. |
| `.superpowers/`, `.jarvis-map/`, `.omx/logs/` | Tool/session artifacts; never product authority. |

## 13. Change control

Any future plan or implementation change must state:

- which section of this master plan it changes;
- whether it is a product decision, a contract change, an implementation change, or evidence correction;
- which module/interface/seam owns the change;
- which existing scope is removed or deferred to keep the plan bounded;
- which acceptance gate will prove it;
- whether the change supersedes a prior document.

If a proposed UI control cannot answer those questions, it remains a visual exploration and must not enter the product renderer. If a feature repeatedly requires edits across unrelated modules, stop and redesign the seam before adding more screens.

**End state:** one product definition, one target layout, one executable scope, one evidence vocabulary, and one place to decide what happens next.
