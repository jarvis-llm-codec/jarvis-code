# 2026-08-18 Astryx Renderer Execution Evidence

## Evidence state

This record proves a fresh renderer implementation, preview interaction flow,
static/native contract checks, and replacement macOS bundle. It does not claim
that the packaged app has completed a real Finder-launched Jarvis CLI session.

- Repository: `/Users/andrewkim/jarvis_workspace/jarvis-code-gui-astryx`
- Branch: `main`
- Worktree: intentionally dirty; unrelated user changes were preserved
- Visual authority: Astryx Stock, `@astryxdesign/core@0.1.4` and
  `@astryxdesign/theme-neutral@0.1.4`
- Replacement target: `/Users/andrewkim/jarvis_workspace/jarvis-code-gui-astryx/artifacts/Jarvis Code.app`
- Recovery backup: `/private/tmp/jarvis-stock-reset-backup-20260818/`

## Implemented scope

- Replaced the old renderer composition with Astryx `AppShell`, `SideNav`,
  `Layout`, `TabList`, chat primitives, `EmptyState`, and contract-backed
  Settings and Worktree surfaces.
- Extracted bridge subscription, feature reducer dispatch, scoped snapshot
  handling, command error state, prompt recording, and extension response
  dispatch into `src/app/renderer/use-renderer-controller.ts`.
- Kept `src/app/App.tsx` as route and typed command composition; presentational
  components do not import or call `NativeBridge`.
- Added deterministic development-only Settings and Worktree snapshots to the
  preview bridge so those routes can be exercised without pretending that the
  preview proves native runtime behavior.
- Preserved contracts, bridge adapters, feature reducers, native host/runtime,
  persistence, Git, artifact safety, and package provenance.
- Did not add the sample's audio-plugin UX, EQ/spectrum controls, knobs,
  meters, presets, graph-first navigation, neon/glass treatment, or invented
  runtime metrics. No visualization implementation was added because no real
  Host Contract data source currently justifies it.

## Fresh command evidence

| Command | Result | Evidence |
|---|---|---|
| `npm run check` | PASS | 94 Vitest tests; capability matrix 6/6; typecheck; ESLint; Vite/WKWebView bundle; native contract probe; Swift build |
| `npm run macos:package` | PASS | Rebuilt renderer, Swift release binary, replaced the exact `.app` target, ad-hoc signed it, and ran bundle verification |
| `npm run macos:verify-bundle` | PASS | Renderer entry, plist, executable, Mach-O, signature, and WKWebView bundle checks passed |
| `git diff --check` | PASS | No whitespace errors in the dirty worktree |
| source orphan/import scan | PASS | Approved deleted UI modules have no remaining imports; direct Astryx imports are confined to `src/design-system/` |

The production renderer emitted a Vite chunk-size warning at approximately
573 kB minified. The build did not fail; code splitting remains a performance
follow-up rather than a visual or correctness gate.

## Preview interaction evidence

Using the local development preview bridge:

1. Choose project → `sample-project` and select the native-backed preview thread.
2. Start runtime → `Ready`.
3. Open Settings → received and rendered a scoped runtime settings snapshot.
4. Open Worktree → received and rendered a scoped orchestration snapshot and
   selected-context panel.
5. Return to Conversation → preserved project/thread scope.
6. Submit a prompt → rendered user, assistant streaming, tool-running, tool
   succeeded, and ready states; the composer exposed Stop while busy.

The preview bridge is explicitly development-only. These observations are not
evidence of `host.ready`, real executable discovery, or a real Jarvis CLI
prompt.

## Visual evidence

The actual renderer was inspected at fixed browser viewports:

- Astryx Stock reference: `1180×760`, `760×540`, and `390×844`;
- product empty Conversation shell: `1180×760`, `760×540`, and `390×844`;
- product ready/streaming Conversation, Settings, and Worktree surfaces:
  `1280×800` preview interaction captures.

The viewport DOM metrics reported no horizontal overflow for the inspected
Stock and product states (`scrollWidth === innerWidth`). At compact and narrow
widths Astryx responsive navigation collapses to a reversible menu and the
composer remains visible. The visual record does not yet cover native-window
screenshots, 200% zoom, reduced motion, approval, error, or recovery states.

## Native launch smoke and gap

The final bundle was launched with:

```text
open -n "/Users/andrewkim/jarvis_workspace/jarvis-code-gui-astryx/artifacts/Jarvis Code.app"
```

The final packaged executable remained alive as:

```text
15407 /Users/andrewkim/jarvis_workspace/jarvis-code-gui-astryx/artifacts/Jarvis Code.app/Contents/MacOS/JarvisCodeDesktop
```

This is a process-liveness smoke only. It does not prove Finder-launched
`host.ready`, Jarvis executable discovery, real runtime start, prompt/stream,
stop/recovery, or native Settings/Worktree snapshots. Those remain the next
acceptance gate and must not be represented as passed.

## Next gate

Run the packaged app in a clean Finder environment and capture:

- `host.ready` and native workspace snapshot;
- real project/thread selection and persistence;
- runtime discovery → ready → prompt → streamed event → stop/recovery;
- native Settings refresh and Worktree snapshot/explicit unavailable state;
- native screenshots at the required viewports and the remaining accessibility
  states.
