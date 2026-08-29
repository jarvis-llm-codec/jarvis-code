# 2026-08-18 project.choose timeout and visual pass

## Scope

This record follows the Astryx renderer reset evidence in
[`2026-08-18-astryx-renderer-execution.md`](2026-08-18-astryx-renderer-execution.md).
It records the user-reported `Host command project.choose timed out` failure and
the subsequent fixed-viewport UI pass. The repository remains an intentionally
dirty rebuild checkout; unrelated user changes were preserved.

## Root cause and fix

`project.choose` opens an AppKit `NSOpenPanel`. The folder picker is user-paced,
while `NativeBridge.send()` has a 15-second command timeout. The native message
handler previously waited for `runModal()` before posting `host.ack`, so leaving
the picker open longer than 15 seconds rejected the renderer promise with the
timeout message.

The native handler now:

1. posts `host.ack` as soon as the validated `project.choose` command is
   accepted;
2. returns to the main run loop before presenting `NSOpenPanel` asynchronously
   with `begin(completionHandler:)`, so the picker never blocks command
   acknowledgement;
3. reports the eventual folder-selection/store failure through `host.error`,
   while a successful selection continues to emit `workspace.snapshot`.

This preserves the distinction between command acceptance and the
user-completed folder-selection outcome. `NativeBridge` also retains and
replays `host.ready` and `workspace.snapshot` so a late React subscription does
not leave the shell in a false connecting/empty state.

## UI pass

The fixed-viewport review found three concrete product issues and addressed
them without inventing capability data:

- initial `Worktree` and `Settings` tabs were shown as active controls before a
  valid project/thread scope existed; they are now contextual and appear only
  after a selected session exists;
- a no-project shell displayed runtime `Stopped`, which implied a session that
  did not exist; it now displays `No session`;
- the first screen relied on a large generic empty state; it now explains the
  real next action and shows the actual `Native bridge` and `Workspace
  boundary` readiness states. The empty and ready states now use a bounded
  Astryx `Section` scope aside to keep host/project/thread meaning visible
  without introducing telemetry or decorative dashboard cards. The Ready state
  exposes three real prompt actions that use the existing `runtime.prompt`
  path, plus the normal composer.

The conditional Worktree contextual panel remains conditional on a real
orchestration snapshot. No permanent inspector, fake telemetry, file tree,
plugin controls, or sample-derived UX was added.

## Fresh verification

| Check | Result |
|---|---|
| `npm run macos:test` | PASS — native contract probe |
| `npm run check` | PASS — 16 files, 95 tests, capability matrix, typecheck, lint, build, native probe, Swift build |
| `npm run test` | PASS — 16 files, 95 tests |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm run build` | PASS — renderer bundle inlined and verified |
| `npm run macos:package` | PASS — exact app target rebuilt and ad-hoc signed |
| `npm run macos:verify-bundle` | PASS |
| `codesign --verify --deep --strict --verbose=2 "artifacts/Jarvis Code.app"` | PASS |
| fixed preview `1280×800` | PASS — no horizontal overflow; initial, ready, settings, worktree, and streaming states inspected; scope aside fits above composer |
| fixed preview `760×540` | PASS — contextual tabs removed before scope; Add workspace action visible |
| fixed preview `390×844` | PASS — responsive navigation and vertical overflow remain usable |

## Native smoke boundary

The replacement executable was launched from the exact bundle path and WebKit
logs recorded a visible, completed renderer page load and first meaningful
paint. The current desktop session exposed the AppKit window inconsistently
across Spaces; a coordinate click after activation landed on the frontmost
Chrome window rather than the Jarvis picker, and the WKWebView did not expose
internal buttons reliably through System Events. This turn therefore did not
complete a real folder selection or a real Jarvis runtime prompt. The native
`project.choose` fix is source-, contract-, and build-verified, but the
user-facing acceptance gate remains:

1. bring the rebuilt `Jarvis Code.app` window to the front;
2. click `Add workspace`;
3. leave the native folder picker open for more than 15 seconds;
4. select a local project folder;
5. confirm that no `project.choose timed out` error appears and that a
   `workspace.snapshot` selects the project/thread;
6. start the real runtime and complete a prompt/stream/stop smoke.

The packaged target remains:
`/Users/andrewkim/jarvis_workspace/jarvis-code-gui-astryx/artifacts/Jarvis Code.app`.
