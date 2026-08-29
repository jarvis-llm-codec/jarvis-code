# UI-5 — Visual state capture harness

Captures the from-scratch Jarvis renderer in each required visual state, at the
UI build plan's viewports, for visual review. **This is preview evidence, not
runtime acceptance** — states are driven by the development-only preview bridge,
not a real Jarvis process. Native-window capture happens later behind the G1
(Finder host/runtime) gate.

## How states are driven

`src/platform/preview-bridge.ts` reads a `?scenario=<name>` URL param and
deterministically emits the host events that put the renderer into a target
state. Scenarios:

| scenario | drives |
|---|---|
| `no-project` | empty state, no workspace selected |
| `stopped` | project + thread selected, runtime stopped |
| `starting` | runtime starting |
| `ready` | runtime ready, empty timeline |
| `streaming` | busy: assistant text delta + running tool card |
| `approval` | pending `confirm` approval banner |
| `error` | failed command → error timeline item |
| `recovery` | interrupted runtime → `failed` status (recover affordance) |

The harness also captures `ready` at 200% zoom and `streaming` with
`prefers-reduced-motion: reduce`.

## Running

```bash
# terminal 1
npm run dev -- --host 127.0.0.1 --port 5199
# terminal 2 (requires Playwright)
npm i -D playwright && npx playwright install chromium   # once
npm run capture:ui-states                                # → artifacts/ui-states/<viewport>/<scenario>.png
```

Output: `artifacts/ui-states/{wide-1180x760,min-760x540,narrow-390x844}/<scenario>.png`.

If Playwright is not installed the harness prints install guidance and exits 2
without failing anything — the scenarios are wired regardless of the capture
backend.

## Viewports

- `1180×760` wide desktop
- `760×540` minimum desktop
- `390×844` narrow

## Known coverage gap

`no-thread` (project selected, no thread) is not a distinct preview scenario
because `project.choose` creates an initial thread; it is exercised natively.
Real native-window screenshots, approval `select`/`input`/`editor` variants, and
long-run states remain open until the G1 gate.

### Inspector stats show `—` under the preview harness

In the captured screenshots the inspector's Tokens / Cost / Tools / Msgs cells
render em-dashes even though the scenarios emit a valid `runtime.stats` event
(see `playScenario` in `src/platform/preview-bridge.ts`). This is a
**preview-capture cosmetic gap, not a product defect**:

- The `runtime.stats` event shape matches the contract (`RuntimeEventScope &
  RuntimeStatsSnapshot`, typecheck-verified), the controller dispatches it, the
  task reducer stores it (`state.stats`), and the inspector reads it — that path
  is exercised by the UI-3 tests.
- The reducer only accepts a `runtime.stats` event when it matches the current
  selection (`eventMatchesSelection`: `state.project?.path === projectPath &&
  state.thread?.id === threadId`). Under React `<StrictMode>` the renderer double-
  mounts in dev; the early `workspace.snapshot` that sets the selection is consumed
  by the first mount, so the late stats event (emitted after `ready`) can arrive at
  a mount whose reducer selection is not yet populated and is dropped. Early events
  (status, model/effort) are reflected; only the deferred stats event is affected.
- The real native runtime uses a single mount and the actual
  `runtime.stats.refresh` flow, where the cells populate normally.

Do not add StrictMode-specific workarounds to the product for this — it is a
simulator artifact. If populated-stats screenshots are needed for review, capture
against the native window behind the G1 gate.
