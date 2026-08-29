# 2026-08-29 — Native JLC memory handler

## What

Native (Swift) side of the JLC memory view. Completes the seam whose renderer
half shipped in the same branch (`feature/ui-retry-exposure`, commit for the
inspector Memory view). The native host now:

- Reads and parses `<selectedProject>/JARVIS.md` locally (native owns the
  filesystem; the renderer only inspects). Section parsing mirrors the sidecar
  `jarvis_sidecar/memory_files.py` canonical set: NOW / MAP / LAW / BAN / HABIT /
  WHY / OMM / RAW, plus frontmatter `project` / `updated`. Read capped at 60 KB
  to match `read_project_memory`.
- Proxies section edits to the JLC sidecar `POST /update_jarvis_md`
  (`{project_path, field, value}`) — the sidecar owns the atomic write + the
  `updated:` frontmatter bump — then re-reads and re-emits the snapshot.
- Proxies recall to the sidecar `POST /recall` (`{queries:[q], top_k:5}`) and
  normalizes the first result into the renderer's `memory.recall.result` shape.

Sidecar base URL: `$JLC_SIDECAR_URL` else `http://127.0.0.1:8765`. Sends the
`X-Jarvis-Pair` header when `$JARVIS_PAIR_ID` is set, matching the pi extension.

## Files

- `macos/Sources/JarvisCodeApp/MemoryService.swift` (new) — JARVIS.md read/parse
  + sidecar HTTP client (URLSession, off-main via reviewQueue at the call site).
- `macos/Sources/JarvisCodeApp/HostContracts.swift` — `hostContractVersion` 10→11;
  `memory.refresh` / `memory.updateSection` / `memory.recall` command types +
  `field`/`value`/`query` fields + decode (field validated against the canonical
  section set; value bounded 60 KB).
- `macos/Sources/JarvisCodeApp/NativeHostController.swift` — inject `MemoryService`;
  handle the three commands scoped to the selected project (scope re-checked on
  the main thread after the async sidecar call, mirroring the worktree handler);
  `emitMemorySnapshot` / `emitMemoryRecall` emitters.

## Verification

- `swiftc -parse` clean on MemoryService.swift, HostContracts.swift,
  NativeHostController.swift (no syntax errors).
- Full `swift build` is **sandbox-blocked** in this environment
  (`sandbox-exec: sandbox_apply: Operation not permitted` when SwiftPM compiles
  the manifest) — same constraint recorded in the native-account-scanner note.
  Type-level compilation + a packaged-.app run remain to be done in a
  build-capable environment.
- Renderer side stays green: `npm run typecheck`, `npm run lint`,
  `vitest` (memory reducer + contract validators) all pass; the preview harness
  exercises the same command/event shapes the native host now emits.

## Open

- Compile + link the Swift target and run `Jarvis Code.app` against a live
  sidecar to confirm `/update_jarvis_md` + `/recall` round-trip end-to-end.
- Add `AccountScannerService`-style unit tests for `MemoryService` section
  parsing (also build-env gated).
