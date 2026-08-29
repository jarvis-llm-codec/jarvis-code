# Build-Verification Checklist

> Why this exists: the renderer (TypeScript/React) is fully gated in this
> environment — `npm run typecheck`, `npm run lint`, and `vitest` all run and
> pass. The **native macOS host** (Swift) is **not** verifiable here: SwiftPM's
> manifest compile is refused by the sandbox
> (`sandbox-exec: sandbox_apply: Operation not permitted`), so only
> `swiftc -parse` (syntax) has been run on the Swift sources. Everything below
> needs a build-capable macOS environment (Xcode / SwiftPM able to spawn the
> sandboxed compiler, plus a running JLC sidecar).
>
> Per-feature detail lives in `docs/rebuild-evidence/2026-08-29-*.md`; this file
> is the single actionable checklist that folds their "Open" sections together.

## 0. Preconditions

- [ ] macOS with Xcode command-line tools; `swift build` can spawn its sandboxed compiler (i.e. not itself inside a restrictive outer sandbox).
- [ ] JLC sidecar reachable at `http://127.0.0.1:8765` (or `$JLC_SIDECAR_URL`). Confirm: `curl -s http://127.0.0.1:8765/status`.
- [ ] Renderer built: `npm ci && npm run build` (produces the WKWebView bundle the host loads).

## 1. Native compile (type-level)

- [ ] `cd macos && swift build` succeeds (release: `swift build -c release`).
- [ ] No warnings-as-errors regressions in `HostContracts.swift`, `NativeHostController.swift`.
- [ ] New services compile and link:
  - [ ] `MemoryService.swift`
  - [ ] `RoleModelService.swift`
  - [ ] `AttachmentService.swift`
- [ ] `hostContractVersion == 13` matches the renderer's `HOST_CONTRACT_VERSION` (host.ready handshake will reject a mismatch).

## 2. Packaged `.app` acceptance

- [ ] Launch `Jarvis Code.app` against a live sidecar; `host.ready` fires with `contractVersion: 13`, `platform: "macos"`.
- [ ] Status bar shows Host connected; composer enabled.

## 3. Live round-trips (contract-backed features)

### JLC memory (v11 domain)
- [ ] Inspector → Memory: `memory.refresh` reads the selected project's real `JARVIS.md`; the 8 sections (NOW/MAP/LAW/BAN/HABIT/WHY/OMM/RAW) render with real bodies.
- [ ] Edit a section → Save → `memory.updateSection` proxies `POST /update_jarvis_md`; the file is atomically rewritten and the `updated:` frontmatter bumps; snapshot re-renders.
- [ ] Recall query → `memory.recall` proxies `POST /recall`; BM25→bge-m3 result text + fragments + confidence render.
- [ ] Scope guard: switching project mid-request does not leak another project's memory.

### Per-role model harness (v12 domain)
- [ ] Inspector → Harness: `runtime.roleModels.refresh` reads `GET /llmsetting/catalog`; chat/subagent/encoder slots show real current models + the flat catalog.
- [ ] **Pin the real catalog shape**: confirm `providers[].models` is string ids vs objects (the parser tolerates both — record which the live sidecar returns).
- [ ] Change a role's model → `runtime.roleModels.setModel` proxies `POST /llmsetting/apply` (encoder also writes the `router` lane); a live model swap takes effect for that role.
- [ ] Fallback chains display read-only (no accidental write path).

### File attachments (v13 domain)
- [ ] Composer `+` → Files and folders opens `NSOpenPanel` (multi-select).
- [ ] Picked files appear as attach cards with correct kind/mimeType/size; remove (×) and clear work.
- [ ] Send a prompt with attachments → `runtime.prompt` carries `attachmentIds`; attachments clear after send.
- [ ] **Runtime consumption (not yet implemented):** the prompt path resolves `attachmentIds` via `AttachmentService.urls(for:)` and passes bytes to the provider. Implement + verify end-to-end.
- [ ] Trust boundary: renderer never receives a readable path; the id→URL map stays native-side.

### AI accounts (earlier)
- [ ] `accounts.detect` scans real CLI credential locations; `accounts.register` persists — verify against the account-scanner note.

## 4. Native unit tests (build-env gated)

- [ ] `MemoryService`: `JARVIS.md` section parsing (regex boundaries, frontmatter, 60 KB cap).
- [ ] `RoleModelService`: catalog shaping + `provider/model` spec parse + `/llmsetting/apply` body.
- [ ] `AttachmentService`: kind/mimeType inference; opaque id↔URL map; `urls(for:)`.
- [ ] Wire these into `npm run macos:test` (or the Swift test target) so they run alongside the renderer suite.

## 5. Cross-checks

- [ ] Windows fixtures (`docs/windows/host-contract-v13-fixtures.json`) still match `hostContractVersion` — the shared validator test asserts this.
- [ ] Re-run the full renderer suite after any contract change: `npm run typecheck && npm run lint && npx vitest run`.

## Deferred by design (planned — no runtime contract yet)

Not build-gated; these are honest `planned`/`unavailable` states awaiting a
runtime contract, not bugs:

- Fast / Speed lane, Goal, Plan mode, Record a skill, Plugins.
- "Don't work in a project" (project un-scope).
- Voice / STT.
- Image-attachment thumbnails (currently a generic glyph).

## CI note

There is no CI workflow in this repo yet (`statusCheckRollup` is empty on PRs).
A minimal GitHub Actions job running `npm ci && npm run typecheck && npm run lint
&& npx vitest run`, plus `swift build` on a macOS runner, would turn this manual
checklist into an automated gate.
