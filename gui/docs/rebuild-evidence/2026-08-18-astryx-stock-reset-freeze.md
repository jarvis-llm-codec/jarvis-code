# 2026-08-18 Astryx Stock Renderer Reset Freeze

## Approval and scope

The user approved the following bounded reset:

> `DESIGN.md` and the canonical visual sections use Astryx Stock Design as the visual standard. After evidence freeze, replace the current `src/app` UI composition, `src/styles.css`, obsolete design-system implementation, UI-only tests, and preview-only UI fixtures. Preserve `src/contracts`, `src/platform` bridge, `src/features` reducers/state, native host/runtime/persistence/Git/artifact safety. Treat the existing 2+1 shell as a hypothesis to revalidate against the stock baseline.

This record freezes the pre-reset renderer behavior and does not authorize changes to native/runtime or capability authority.

## Source state

- Repository: `/Users/andrewkim/jarvis_workspace/jarvis-code-gui-astryx`
- Branch: `main`
- Revision at freeze: `8029a89f2d6489ce39a408eaf9133fb114c264a5`
- Existing dirty changes were preserved; no reset, checkout, or clean was used.
- Recovery backup: `/private/tmp/jarvis-stock-reset-backup-20260818/`

## Preserved behavior evidence

The pre-reset `App.tsx` coordinated one native/preview bridge subscription with the existing `taskReducer`. The visible command map was:

| Visible action | Host command | Guard |
|---|---|---|
| Add/choose project | `project.choose` | none; native picker is authoritative |
| Select project | `project.select` | selected project ID |
| Select thread | `thread.select` | selected thread ID |
| New thread | `thread.create` | selected project exists |
| Start/restart runtime | `runtime.start` | available project and selected thread |
| Stop runtime | `runtime.stop` | runtime may be active |
| Cancel active response | `runtime.abort` | runtime is busy |
| Send prompt | `runtime.prompt` | selected thread and runtime `ready`/`busy`; busy uses `followUp` |
| Respond to extension request | `runtime.respondToExtension` | request ID and typed response |

The preserved reducer and contract semantics include:

- `host.ready` readiness state;
- project/thread snapshot and selection;
- runtime stopped/starting/ready/busy/stopping/failed states;
- prompt, assistant stream, tool execution, approval, error, and diagnostics timeline items;
- runtime retry and queue snapshots;
- selected-scope filtering for late runtime events;
- explicit stop, abort, retry, and interrupted-session recovery affordances.

These are behavior evidence for the replacement renderer. The old DOM tree, labels, CSS selectors, and visual hierarchy are not design templates and are intentionally not preserved.

## Accidental behavior to discard

- custom Jarvis shell composition and visual token hierarchy;
- duplicated or overly broad header/status/panel layout rules;
- UI-only tests whose assertion was primarily the presence or absence of legacy labels;
- preview-only stock baseline harness in product source;
- unsupported attachment, file, settings, inspector, review, artifact, and worktree controls when no active contract-backed surface exists;
- the assumption that the existing 2+1 layout is the correct final composition.

## Deletion boundary

Approved for replacement after this freeze:

- `src/app` UI composition and UI-only tests;
- `src/styles.css`;
- obsolete Jarvis-specific design-system wrappers/tokens and preview-only baseline layout;
- preview-only product fixture components.

Explicitly preserved:

- `src/contracts/**`;
- `src/platform/**` bridge adapters;
- `src/features/**` state/reducer and capability tests;
- `macos/Sources/JarvisCodeApp/**` native host/runtime/persistence/Git/artifact authority;
- native verification, packaging, and capability evidence scripts;
- Astryx package provenance and template reference documents.

## Astryx baseline provenance

- `@astryxdesign/core@0.1.4`, MIT, Meta Open Source, `facebook/astryx`, `packages/core`;
- `@astryxdesign/theme-neutral@0.1.4`, MIT, Meta Open Source, `facebook/astryx`, `packages/themes/neutral`;
- reference template extraction recorded with `@astryxdesign/cli@0.1.8`;
- product imports must remain behind `src/design-system/`.

## Replacement acceptance seed

The fresh renderer must not proceed to feature reintegration until these are independently evidenced:

1. Astryx Stock baseline screenshot and primitive review at the pinned versions;
2. Finder-launched host readiness and real Jarvis runtime smoke;
3. Settings → previous context → Worktree/Conversation navigation invariant;
4. fixed viewport screenshots at 1180×760, 760×540, and narrow width, including loading, empty, unavailable, error, approval, streaming, and stopped states.

