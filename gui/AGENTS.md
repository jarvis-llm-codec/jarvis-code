# Jarvis Code project instructions

## UI/UX work

The renderer is being built **from scratch** as a Jarvis-owned shell. For any UI
work, follow these documents in order:

- Visual brief: [`DESIGN.md`](DESIGN.md)
- Design-system contract: [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md)
- UI build plan (phases UI-0…UI-7): [`docs/UI_BUILD_PLAN.md`](docs/UI_BUILD_PLAN.md)

Rules:

- Use Astryx neutral **as a token source** through `src/design-system/`; do not
  compose stock Astryx template pages and do not introduce a second theme engine.
- Navigation and status use the Jarvis custom SVG icon set (`src/design-system/icons/`).
  Never use emoji glyphs in the UI.
- Product CSS references `--jc-*` semantic tokens (aliases of Astryx neutral), never raw hex.
- Do not add a UI control unless a typed Host Contract command/event backs it, or
  render it as an explicit `unavailable` / `planned` / `beta` state with a reason.
  A visual mockup never creates a capability.
- Preserve user changes in the existing worktree. Do not delete or replace the
  `Jarvis Code.app` artifact boundary without explicit instruction.

## Renderer boundary

Astryx primitives are imported through `src/design-system/`. Renderer code must
continue to send versioned commands through the existing bridge (via the renderer
controller) and must not access the filesystem or spawn processes directly.
