# Jarvis Code Desktop — UI Build Plan (Astryx × Orca)

**Status:** Active UI build plan — supersedes prior visual/renderer direction
**Reviewed:** 2026-08-28
**Product/rebuild authority:** [`PRODUCT_MASTER_PLAN.md`](PRODUCT_MASTER_PLAN.md)
**Visual baseline:** Astryx neutral (`@astryxdesign/core@0.1.4`, `@astryxdesign/theme-neutral@0.1.4`)
**Reference product:** Orca (workspace-tabs desktop shell) — structure/behavior reference only, not a visual copy

> This plan replaces the previous UI direction. It does NOT change native/runtime
> authority, the Host Contract, feature reducers, or the RPC parity confirmed below.
> It re-specifies the renderer composition, visual language, icon set, and build order.

---

## 0. RPC parity — confirmed (blocker cleared)

The CLI (`jarvis_version.json` = **1.01.0**) fully backs the app's `jarvis --mode rpc`
NDJSON contract. Verified against CLI source (`pi/packages/coding-agent/src/modes/rpc/`):

| Item | CLI 1.01.0 | Native App | Parity |
|---|---|---|---|
| `--mode rpc` (space form) | `cli/args.ts:74` (`text\|json\|rpc`) | `["--mode","rpc"]` `RuntimeSupervisor.swift:937` | ✅ |
| NDJSON LF-only framing | `modes/rpc/jsonl.ts` | JSONL line parse | ✅ |
| 26 command types | all present (`rpc-mode.ts`) | all sent | ✅ |
| Streamed events **un-enveloped** (bare `type`) | `session.subscribe → output(event)` | parses bare `type` `RuntimeSupervisor.swift:876` | ✅ |
| thinking-level enum (8 values) | `off\|minimal\|low\|medium\|high\|xhigh\|max\|ultra` | identical `host-contract.ts:8`, `validators.ts:87` | ✅ |

**Implication for UI:** every runtime surface the UI draws (prompt, streaming timeline,
tool activity, approvals, model/effort, queues, stats, export, recovery) is backed by a
real command/event. The UI may render these as live controls, NOT as "unavailable".

**Still gated (NOT a contract problem):** the Finder-launched `host.ready` + executable
discovery path (macOS is CLI-beta per upstream README). This is a launcher/PATH concern,
independent of the renderer. UI build proceeds in parallel; G1 is proven separately.

**Caveats the renderer must respect:**
1. Streamed events arrive at top level keyed by their own `type`
   (`agent_start/end`, `turn_start/end`, `message_start/update/end`,
   `tool_execution_start/update/end`) — never assume a `{type:"event"}` wrapper.
2. Only send thinking-level values from the 8-value set above; gate by the model's
   `supportedThinkingLevels`.
3. Launch with the space form `--mode rpc`; frame strictly on `\n`.

---

## 1. Visual language

Single baseline: **Astryx neutral, dark mode.** No competing token system.

Real Astryx neutral dark tokens used (from `@astryxdesign/theme-neutral@0.1.4`):

```text
body      #1b1b1b     surface   #262626 (lifts interactive controls)
card      #1b1b1b     (same as body — lifts via shadow + inset highlight)
border    rgba(255,255,255,.10)      border-emphasized #525252
text      #fafafa / secondary #a3a3a3 / disabled #525252
accent    #ebebeb (near-white)  on-accent #171717   ← Astryx accent is NEUTRAL, not brand-color
status    green #9fe59b · orange #ffc9a2 · red #ffc6c1 · blue #c7d3ff · yellow #fdcf4f
          status backgrounds are hue-tinted ALPHA overlays (~24%), not solid panels
font      Figtree (body+heading), ui-monospace (code/paths/ids)   base 14 / ratio 1.2
motion    snappy (fast≈125ms, medium≈300ms)
```

Rules:
- **Color carries status only.** Primary buttons/selection/avatar/logo use the neutral
  near-white accent, not orange. No decorative brand color.
- Cards/popovers lift via shadow, not a lighter tone (Astryx dark rule).
- Status always has text + accessible label, never color alone.

Reference mockups (chat artifacts): `jarvis-code-ui-orca-shell`, `jarvis-code-ui-orca-settings`, `jarvis-code-icons`.

---

## 2. Adopted from Orca (structure/behavior, not visuals)

- **Browser-style workspace tab strip** (top): icon + title + close + `＋`; `⌘ Command` palette entry top-right.
- **Hierarchical left tree**: project → branch/worktree, `primary` badge + status dot.
- **Icon-tab inspector** (right): Runtime / Worktree / Review / Source Control switched by an icon segment bar + current-mode title + `⋯`.
- **Full-width bottom status bar**: context gauge, runtime state, model·effort, git branch, memory, and error state (e.g. "session recovering") always visible.
- **Settings**: `← Back to app` deterministic return, `⌘F` search, category-grouped nav (Runtime / Capabilities / Set up) with status badges, detail = grouped cards with **right-aligned inline controls** (toggle / select / path+Browse).

Button-placement rules (Orca-informed):
- Approval: `Approve` (primary) + `Approve & remember` grouped left; destructive `Decline`
  pushed to the right, ghost/low-emphasis. (Consider a confirm dialog for destructive.)
- Composer: left = mode/context chips (`Steer next`, `＠ Context`); right = `⌘↵` + send.
- Settings rows: label+description left, control right-aligned, consistent across all rows.

---

## 3. Icon set (replaces emoji)

Custom line icons — 1.6px stroke, 24px grid, `currentColor`, no fill. Ship as React
components under `src/design-system/icons/`. Set: tasks, automations, project,
conversation, runtime, worktree, review, source-control, settings, command, approval,
and the `◯~◯` Jarvis mark. Reference: artifact `jarvis-code-icons`.

Rule: navigation and status never use emoji glyphs; use the icon set so weight, color,
and focus are controllable and consistent.

---

## 4. Capability visibility (no fake controls)

Because RPC parity is confirmed, these render as LIVE: Conversation prompt/stream, tool
activity, approvals (Manual/Auto/Skip), model + effort (8-value), Steer/Follow-up queues,
session stats, export HTML, compact, clone/fork, recovery.

These render as explicit non-live states (Host Contract has no typed backing yet):
- Explorer / file tree → `unavailable` (no directory/file contract)
- Worktree Chat → `planned`
- Sources & Outputs registry → deferred
- Artifacts → `beta` (bounded preview only)

Settings nav shows these with `unavailable` / `planned` / `beta` badges rather than fake rows.

---

## 5. Build order

Renderer/design-system work is independent of the G1 launcher gate and starts now.

**UI-0 — Design system foundation**
- `src/design-system/icons/` (icon set above), token CSS variables mapped to Astryx neutral,
  thin Astryx wrapper primitives (Button, Text, StatusDot, Badge, ProgressBar, Card,
  SideNav, Tab, Chat family, ChatComposer, EmptyState). Accessibility defaults baked in
  (focus ring, reduced-motion, contrast, keyboard).

**UI-1 — Shell composition** (replaces `StockWorkspace.tsx`)
- Workspace tab strip, hierarchical project→branch left tree, center Conversation +
  contextual tabs, icon-tab inspector, full-width status bar. Reuse
  `use-renderer-controller.ts` (single bridge subscription) + existing reducers unchanged.

**UI-2 — Conversation surface**
- Streaming timeline keyed on bare `AgentEvent.type`; tool-activity cards; approval banner
  with Orca button placement; composer with grouped actions; model/effort selector gated by
  `supportedThinkingLevels`.

**UI-3 — Inspector modes**
- Runtime (stats/process/policy), Worktree (read-only), Review (Source Control diff),
  Source Control. Explicit unavailable states for un-backed modes.

**UI-4 — Settings**
- `← Back to app` deterministic return context (project+thread+tab+inspector mode),
  `⌘F`, category groups + capability badges, right-aligned inline controls.

**UI-5 — State + visual acceptance**
- Every state screenshotted at `1180×760`, `760×540`, narrow: no-project, no-thread,
  stopped, starting, ready, streaming, approval, unavailable, error, recovery, Settings
  return, 200% zoom, reduced motion.

**UI-6 — Wire to real host (depends on G1)**
- Once Finder `host.ready` + executable discovery is proven, drive the shell with the real
  runtime end-to-end. Replace legacy "absence-of-label" tests with navigation/capability tests.
- **Renderer side is ready:** `createWebKitBridge()` transports commands via
  `window.webkit.messageHandlers.jarvisHost` and receives events via
  `window.jarvisHostReceive` (command-id correlation, 15s timeout, ack/error
  matching, `host.ready`/`workspace.snapshot` retained for late subscribers).
  `App.tsx` already wires host.ready → project/thread select → runtime.start →
  prompt → stream. Fallback chain: native → preview → explicit unavailable.
- **G1 dependency closed in code:** the node-discovery blocker is fixed via
  `RuntimeSupervisor.augmentedPath` (see rebuild-evidence 2026-08-28). `host.ready`
  is emitted from `NativeHostController.swift`.
- **Acceptance is an environment step, not code:** run `scripts/ui6-acceptance.sh`
  in a build-capable env (Xcode CLT, outside any sandbox) — it builds, packages,
  verifies the bundle and runs native probes, then prints the manual Finder-launch
  checklist (G1 host.ready + runtime discovery, G3 core loop, G2 Settings/Worktree
  return). Record results in a new `docs/rebuild-evidence/<date>-ui6-finder-acceptance.md`.

**UI-7 — Release hardening**
- **Bundle size (done):** the renderer is intentionally a single IIFE bundle inlined
  into the WKWebView (`scripts/inline-renderer-bundle.mjs` asserts one entrypoint), so
  code-splitting is an anti-pattern here — it would break the inline step and buys
  nothing on a local `file://` load. Resolved the >500kB advisory by raising
  `build.chunkSizeWarningLimit` to 700 in `vite.config.ts` with a comment; ~508kB min /
  ~135kB gzip (React 19 + Astryx, largely required). Do NOT add manualChunks.
- **Accessibility review (open):** keyboard-only traversal of the primary loop, 200%
  zoom, increased contrast, reduced motion, visible focus, semantic status text.
  Design-system defaults (focus ring, reduced-motion guard) are in `tokens/jarvis-tokens.css`;
  a full native-window audit is pending the packaged build.
- **Signing / notarization / distribution (open, credential-gated):**
  `scripts/release-macos-adhoc.sh` (ad-hoc DMG/ZIP, local test) and
  `scripts/release-macos.sh` (Developer ID + notarization) already exist. Run in a
  build-capable env with the appropriate credentials; record results in rebuild-evidence.
- **Long-run / performance (open):** cold-start and memory under a real long-running
  runtime session, measured after UI-6 Finder acceptance.

---

## 6. Change control

This plan owns renderer composition, visual language, icon set, and UI build order only.
It defers to `PRODUCT_MASTER_PLAN.md` for scope/phase gates, to `host-contract.ts` for
wire shape, and to the confirmed RPC parity in §0 for what the UI may render as live.
Any new UI control must map to a backed command/event or render as an explicit
unavailable/planned state.
