---
name: Jarvis Code Desktop
description: Visual brief for the from-scratch Jarvis Code renderer — Astryx neutral tokens under a Jarvis-owned shell.
---

# Jarvis Code Desktop — Visual Brief

**Status:** canonical visual brief (from-scratch UI)
**Reviewed:** 2026-08-28
**Product authority:** [`docs/PRODUCT_MASTER_PLAN.md`](docs/PRODUCT_MASTER_PLAN.md)
**UI build plan:** [`docs/UI_BUILD_PLAN.md`](docs/UI_BUILD_PLAN.md)
**Design-system implementation:** [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md)

## 1. Decision

The renderer is designed **from scratch** as a Jarvis-owned shell. It uses the
Astryx neutral theme **as a token source only** (`@astryxdesign/core@0.1.4`,
`@astryxdesign/theme-neutral@0.1.4`) — not as a fixed page composition. The prior
"Astryx Stock single baseline / 2+1 Inspector hypothesis / stock comparison route"
direction is retired and must not be reintroduced.

What this means concretely:

- **Tokens, not templates.** Astryx neutral supplies color, typography, spacing,
  radius, and motion tokens. Jarvis owns the shell layout, navigation, and
  interaction states.
- **Jarvis-owned primitives.** Product components (icons, shell, inspector,
  settings) are Jarvis code. Astryx primitives are consumed only through the
  `src/design-system/` seam where they fit; there is no obligation to compose a
  stock template page.
- **No stock comparison surface.** The `?theme=astryx-stock` route and the
  `StockReference` harness are removed. There is one product renderer.

## 2. Visual language

Single baseline: **Astryx neutral, dark mode.**

```text
body      #1b1b1b     surface   #262626 (lifts interactive controls)
card      #1b1b1b     (same as body — lifts via shadow + inset highlight)
border    rgba(255,255,255,.10)      border-emphasized #525252
text      #fafafa / secondary #a3a3a3 / disabled #525252
accent    #ebebeb (near-white)  on-accent #171717   ← accent is NEUTRAL, not a brand color
status    green #9fe59b · orange #ffc9a2 · red #ffc6c1 · blue #c7d3ff · yellow #fdcf4f
          status backgrounds are hue-tinted ALPHA overlays (~24%), not solid panels
font      Figtree (body+heading), ui-monospace (code/paths/ids)   base 14 / ratio 1.2
motion    snappy (fast≈125ms, medium≈300ms)
```

Rules:

- **Color carries status only.** Primary buttons, selection, avatar, and logo use
  the neutral near-white accent — never a decorative brand color.
- Cards and popovers lift via shadow, not a lighter tone (Astryx dark rule).
- Status always has text + accessible label; never color alone.
- Navigation and status use the Jarvis custom SVG icon set — **never emoji glyphs**.

## 3. Shell composition (Astryx × Orca)

The shell is designed from scratch, informed structurally (not visually) by Orca:

- **Workspace tab strip** (top): brand mark, browser-style thread tabs, `⌘ Command` entry.
- **Hierarchical left rail**: project → branch/thread tree, `primary` badge, status dots.
- **Center**: conversation-first timeline + grouped composer; contextual tabs for other routes.
- **Icon-tab inspector** (right): Runtime / Worktree / Review / Source Control, switched by an icon segment bar.
- **Full-width status bar** (bottom): runtime state, model·effort, context, git branch, memory.

The project/thread scope must be visible before a prompt is sent (Product §2.3).
The final pane arrangement is owned by the UI build plan, not by any external template.

## 4. Capability honesty

A control is rendered live only when a typed Host Contract command/event backs it.
Un-backed capabilities render as an explicit `unavailable` / `planned` / `beta`
state with a reason — never as a fake control. This survives the visual reset.

Backed & live: conversation prompt/stream, tool activity, approvals (Manual/Auto/Skip),
model + effort (8-value, gated by the model's `supportedThinkingLevels`), Steer/Follow-up
queues, session stats, export, compact, clone/fork, recovery.

Not live (explicit state): Explorer/file tree (`unavailable`), Worktree Chat (`planned`),
Sources & Outputs (deferred), Artifacts (`beta` — bounded preview only).

## 5. Accessibility

Target WCAG 2.2 AA. The primary loop works by keyboard, at 200% zoom, with
increased contrast, and with reduced motion. Focus is always a visible ring (not a
tint). Status changes are announced semantically. Destructive actions are explicit,
persistent controls — the approval banner groups the primary action left and pushes
the destructive `Decline` to the right at reduced emphasis.

## 6. What is retired

- Astryx Stock as a fixed page composition / single visual baseline mandate.
- The `?theme=astryx-stock` comparison route and `StockReference` harness.
- Downloaded Astryx page templates (`shell-nav`, `ai-chat`, `ide`, `settings`, …)
  and the `docs/astryx/` template inventory.
- The "2+1 Inspector is the target shell" hypothesis as an authority.
- Any emoji-based navigation iconography.
- The earlier "Quiet Control Room" token system (already superseded).

These may remain only in historical rebuild-evidence records; they are not an
executable visual direction.
