# Jarvis Code documentation map

The product and rebuild authority is [`PRODUCT_MASTER_PLAN.md`](PRODUCT_MASTER_PLAN.md).
Read it before implementing or interpreting any UI, runtime, or roadmap work.

## Authority order

1. [`PRODUCT_MASTER_PLAN.md`](PRODUCT_MASTER_PLAN.md) — product scope, canonical layout, phase gates, acceptance criteria, and disposition of older plans.
2. [`../src/contracts/host-contract.ts`](../src/contracts/host-contract.ts) plus matching Swift validation — renderer/native wire behavior and safety boundaries.
3. [`CURRENT_ARCHITECTURE.md`](CURRENT_ARCHITECTURE.md) — current modules, interfaces, seams, and runtime topology.
4. [`CURRENT_IMPLEMENTATION_STATUS.md`](CURRENT_IMPLEMENTATION_STATUS.md) — what the current checkout actually contains and what fresh evidence proves.
5. [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md) — semantic tokens and Astryx wrapper implementation rules.
6. [`../PRODUCT.md`](../PRODUCT.md) and [`../DESIGN.md`](../DESIGN.md) — concise product and visual briefs constrained by the master plan.
7. [`rebuild-evidence/`](rebuild-evidence/) — command, package, runtime, and visual evidence; evidence does not create scope.

## Document classes

- **Current authority:** the files listed above.
- **Historical/reference:** dated plans, specs, generated status reports, and legacy architecture snapshots. They explain decisions and implementation history but do not override the master plan.
- **Superseded:** older plans explicitly marked as superseded. They must not be executed as standalone instructions.
- **Tool/session artifacts:** `.omx/`, `.superpowers/`, `.jarvis-map/`, and generated UI state. These are provenance only, never product authority.

## Fast navigation

- Product and rebuild: [`PRODUCT_MASTER_PLAN.md`](PRODUCT_MASTER_PLAN.md)
- Current architecture: [`CURRENT_ARCHITECTURE.md`](CURRENT_ARCHITECTURE.md)
- Current implementation and verification gaps: [`CURRENT_IMPLEMENTATION_STATUS.md`](CURRENT_IMPLEMENTATION_STATUS.md)
- Visual tokens and wrapper rules: [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md)
- UI build plan (from-scratch shell): [`UI_BUILD_PLAN.md`](UI_BUILD_PLAN.md)
- Capability evidence: [`capabilities/README.md`](capabilities/README.md)
- Rebuild evidence: [`rebuild-evidence/`](rebuild-evidence/)

## Status rule

Do not use “complete” for a feature unless the applicable static, native, packaged-runtime, visual, and user-acceptance gates in the master plan are satisfied. In particular, a passing Vite preview, a Swift build, or a structurally valid `.app` does not prove that Finder-launched Jarvis runtime integration works.
