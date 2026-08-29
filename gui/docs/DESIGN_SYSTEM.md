# Jarvis Design-System Contract

**Status:** implementation contract for the from-scratch renderer
**Reviewed:** 2026-08-28
**Product visual brief:** [`DESIGN.md`](../DESIGN.md)
**UI build plan:** [`UI_BUILD_PLAN.md`](UI_BUILD_PLAN.md)
**Product/rebuild authority:** [`PRODUCT_MASTER_PLAN.md`](PRODUCT_MASTER_PLAN.md)

Jarvis uses the pinned Astryx neutral theme as a **token source**. The Jarvis
layer is a thin adapter seam plus Jarvis-owned tokens, an icon set, and the
product shell. It is not a second component library and not a second theme engine,
and it is **not** a stock-template composition.

## Package and provenance lock

- `@astryxdesign/core@0.1.4` — MIT, Meta Open Source, `facebook/astryx`, `packages/core`;
- `@astryxdesign/theme-neutral@0.1.4` — MIT, Meta Open Source, `facebook/astryx`, `packages/themes/neutral`.

Exact versions are declared in `package.json` / `package-lock.json`. An upgrade
requires a new baseline screenshot review and a provenance note. Downloaded page
templates and the `docs/astryx/` inventory have been removed — the renderer does
not compose stock template pages.

## Import and layering rules

Product features import Astryx only from `src/design-system/`. Load order
(`src/design-system/astryx.css`):

```text
@astryxdesign/core/reset.css
  → @astryxdesign/core/astryx.css
  → @astryxdesign/theme-neutral/theme.css
  → src/design-system/tokens/jarvis-tokens.css   (Jarvis semantic tokens)
  → product route/layout CSS (src/app/jarvis-workspace.css)
```

## Jarvis semantic tokens

`src/design-system/tokens/jarvis-tokens.css` defines `--jc-*` variables. These are
**aliases** of Astryx neutral `--color-*` tokens (plus Jarvis-owned geometry:
radius, icon-stroke). Product CSS references `--jc-*` names only — never a raw hex —
so an Astryx theme change flows through automatically. It is not a parallel theme.

The file also carries accessibility defaults: a visible `:focus-visible` ring and a
`prefers-reduced-motion` guard applied across the product tree.

## Icon set

`src/design-system/icons/` — Jarvis-owned line icons: 24×24 grid, 1.6px stroke,
`currentColor`, no fill, built on `JarvisIcon`. Decorative by default
(`aria-hidden`); labeled (`role="img"` + `<title>`) when a `title` is given. These
replace emoji entirely — navigation and status must use the icon set so weight,
color, and focus are controllable. Exported through the `src/design-system/` barrel.

## Adapter surface

The design-system barrel (`src/design-system/index.tsx`) re-exports the Astryx
primitives the product actually uses (`Button`, `Text`, `Badge`, `StatusDot`,
`ProgressBar`, `Card`, `EmptyState`, `Chat`/`ChatComposer`, `SideNav`, `Tab`/`TabList`,
`Layout`, `AppShell`) plus `JarvisTheme` and the Jarvis icon set. The wrapper may set
accessible product defaults. It must not hide an unsupported capability or add a
second theme engine.

`JarvisTheme` wraps Astryx `Theme` in dark mode with the neutral theme and a
`.jarvis-theme-root` scope. There is a single product mode; the former `stock`
comparison mode is removed.

## Rendering architecture boundary

```text
Host Contract / bridge
  → renderer controller (src/app/renderer/use-renderer-controller.ts)
  → feature reducers and snapshots (src/features/**)
  → Jarvis-owned shell (src/app/JarvisWorkspace.tsx)
  → optional feature-owned SVG/Canvas surface (only for real contract data)
```

Visual components receive state from `src/features/**` and typed bridge snapshots.
They never own filesystem paths, process identity, project/thread authority, Git
mutation, artifact identity, credentials, or durable persistence. The controller and
reducers are the state authority; the shell is presentation only.

## Token policy

Astryx neutral tokens (via `--jc-*` aliases) and component variants are the default.
Local styles describe only:

- product route geometry and responsive placement;
- semantic status mapping required by runtime state;
- focus, reduced-motion, zoom, and accessibility corrections.

Disallowed: a parallel token system, gradients, glass, decorative glow, persistent
ambient shadow, fake controls, oversized card stacking, or repeated hard-coded hex
values that should be `--jc-*`/Astryx tokens.

## State policy

Every state surface must represent loading, empty, unavailable-with-reason,
error-with-recovery, approval/input, busy/streaming, stopped/restart, and
stale/interrupted context. Status uses text + accessible labels in addition to
color. A visual component cannot create a new command or capability.

## Verification

Renderer changes are validated by `npm run typecheck`, `npm run lint`,
`npm test` (Vitest, incl. the icon set and shell tests), and `npm run build`.
Native-window screenshots and accessibility review are recorded per the UI build
plan's visual-acceptance phase.
