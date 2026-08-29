# Current implementation status

**Status:** From-scratch Jarvis shell (UI-0…UI-4) static-verified; real host/runtime acceptance remains open
**Reviewed:** 2026-08-28
**Repository:** `/Users/andrewkim/jarvis_workspace/jarvis-code-gui-astryx`
**Product authority:** [`PRODUCT_MASTER_PLAN.md`](PRODUCT_MASTER_PLAN.md)
**Fresh evidence:** [`rebuild-evidence/2026-08-18-astryx-renderer-execution.md`](rebuild-evidence/2026-08-18-astryx-renderer-execution.md)

This document distinguishes implementation, static verification, preview visual
verification, packaging, and real native runtime evidence. A passing preview or
bundle check is not a claim that the product is runtime-complete.

## Preserved native and contract foundation

The rebuild preserved the authority modules and their tests:

- versioned TypeScript/Swift Host Contract validation and capability fixtures;
- native project selection, security-scoped access, project/thread persistence,
  opaque identity, and selected scope;
- supervised Jarvis/Pi + JLC JSONL runtime lifecycle, session bootstrap,
  prompt/abort/stop, streamed events, extension responses, retry/recovery, and
  runtime settings/statistics where supported;
- native Git review and bounded exact-path revert;
- opaque artifact preview handles and bounded non-executing content handling;
- read-only worktree discovery;
- native verification, packaging, and capability evidence scripts.

These modules remain the authority for identity, filesystem paths, process
ownership, persistence, Git mutation, artifacts, and runtime state.

## Current renderer implementation

The renderer is a from-scratch Jarvis-owned shell built on Astryx neutral tokens:

- `src/app/renderer/use-renderer-controller.ts` owns the single bridge
  subscription, host-event dispatch, selected-scope filtering context, command
  error state, prompt recording, extension responses, and scoped refresh actions;
- `src/app/App.tsx` owns route and return-route composition plus typed command
  callbacks (including model/effort mutations); it is not the bridge/reducer
  subscription owner;
- `src/app/JarvisWorkspace.tsx` composes the Jarvis shell — workspace tab strip,
  hierarchical project→thread rail, conversation timeline + composer, icon-tab
  inspector (Runtime / Worktree / Review / Source Control), and full-width status
  bar — with `src/app/jarvis-workspace.css` for layout geometry;
- `src/design-system/` pins the Astryx reset/base/neutral-theme import order,
  adds Jarvis semantic tokens (`tokens/jarvis-tokens.css`, `--jc-*` aliases),
  the custom line-icon set (`icons/`), and the typed adapter used by product
  components;
- `src/platform/preview-bridge.ts` contains a visibly development-only adapter
  with deterministic Settings and Worktree responses for renderer acceptance;
- `src/features/task`, `src/features/runtime-settings`, and
  `src/features/orchestration` remain the state/reducer authorities.

The former Astryx Stock composition (`StockWorkspace`), the `StockReference`
provenance harness, the `?theme=astryx-stock` comparison route, and the downloaded
Astryx page templates have been removed — the renderer is designed from scratch and
uses Astryx neutral as a token source only. No SVG/Canvas visualization is present
because no real contract data source currently justifies one.

## Fresh verification

- **PASS:** `npm run check` — 94 tests, capability matrix 6/6, typecheck, lint,
  production renderer/WKWebView bundle, native contract probe, and Swift build.
- **PASS:** `npm run macos:package` — final renderer and native release bundle
  assembled at `artifacts/Jarvis Code.app`, with ad-hoc signature and inline
  renderer verification.
- **PASS:** `npm run macos:verify-bundle` — bundle structure, plist, executable,
  signature, Mach-O, and renderer entry checks.
- **PASS:** `git diff --check` and approved obsolete-module import scan.
- **PASS (preview visual):** project/thread selection, runtime start, prompt
  streaming/tool timeline, Settings snapshot, Worktree snapshot, and return to
  Conversation were exercised through the local preview bridge.
- **PASS (preview responsive):** Stock and product Conversation states were
  inspected at `1180×760`, `760×540`, and `390×844` with no horizontal overflow
  in the inspected DOM metrics.
- **PASS (process smoke only):** the final `.app` was launched and the packaged
  executable remained alive.

## Open acceptance gates

- Finder-launched packaged flow reaching native `host.ready` and a workspace
  snapshot;
- Finder-environment Jarvis executable discovery and a real CLI session with
  ready → prompt → streamed event → stop/recovery;
- native Settings refresh and Worktree snapshot/explicit unavailable state;
- native-window screenshots, 200% zoom, reduced motion, approval, error, and
  recovery visual states;
- accessibility keyboard/focus review beyond the semantic DOM smoke;
- renderer bundle chunk-size follow-up (approximately 573 kB minified warning);
- a real Host Contract data source before any SVG/Canvas visualization is added.

## Non-claims

The current evidence does not establish:

- real runtime integration merely because the preview bridge responds;
- user acceptance of the visual direction merely because screenshots render;
- Finder/WebKit host readiness merely because the executable stays alive;
- support for Explorer/editor, attachments, Sources & Outputs, Worktree Chat,
  provider accounts, arbitrary command execution, or worker orchestration.

Run the packaged/native gate next. Until it passes, the correct status remains
**static and preview verified, packaged, runtime acceptance open**.
