# 2026-08-29 — Native per-role model harness handler

## What

Native (Swift) side of the per-role model harness (chat / subagent / encoder).
Completes the seam whose renderer half shipped on `feature/ui-model-harness`
(inspector Harness view). The native host now:

- Reads the JLC sidecar `GET /llmsetting/catalog` and shapes it into the
  renderer's `runtime.roleModels.snapshot`: per-role slots (chat/subagent/encoder,
  with `router` folded into encoder) + a flat `availableModels` catalog.
- Applies a role model change via `POST /llmsetting/apply`
  (`{<role>: "provider/model"}`; encoder also writes the `router` lane) — the
  same endpoints `jarvis-code`'s pi extension uses for
  `set_chat_model` / `set_subagent_model` / `set_encoder_model`.

Sidecar base URL: `$JLC_SIDECAR_URL` else `http://127.0.0.1:8765`; sends
`X-Jarvis-Pair` when `$JARVIS_PAIR_ID` is set.

## Files

- `macos/Sources/JarvisCodeApp/RoleModelService.swift` (new) — catalog read +
  `/llmsetting/apply` proxy (URLSession, off-main via reviewQueue at the call site).
- `macos/Sources/JarvisCodeApp/HostContracts.swift` — `hostContractVersion` 11→12;
  `runtime.roleModels.refresh` / `runtime.roleModels.setModel` command types +
  `role` field + decode (role validated to chat/subagent/encoder).
- `macos/Sources/JarvisCodeApp/NativeHostController.swift` — inject
  `RoleModelService`; handle the two commands scoped to the selected
  project/thread (main-thread scope re-check after the async sidecar call, as in
  the memory + worktree handlers); `emitRoleModelsSnapshot`.

## Verification

- `swiftc -parse` clean on RoleModelService.swift, HostContracts.swift,
  NativeHostController.swift.
- Full `swift build` is **sandbox-blocked** in this environment (same
  `sandbox_apply: Operation not permitted` as the account-scanner + memory notes).
  Type-level compile + a `.app` run against a live sidecar remain to be done in a
  build-capable environment.
- Renderer side stays green: typecheck / lint / vitest (role-models reducer +
  contract validators) all pass; the preview harness exercises the same
  command/event shapes the native host now emits.

## Open

- Compile + link the Swift target; drive `Jarvis Code.app` against a live sidecar
  to confirm `/llmsetting/catalog` + `/llmsetting/apply` round-trip and a live
  model swap per role.
- Confirm the sidecar catalog's actual `providers[].models` shape (string ids vs
  objects) against a running sidecar — the parser handles both, but the real
  shape should be pinned.
- `RoleModelService` unit tests (spec parsing, catalog shaping) — build-env gated.
