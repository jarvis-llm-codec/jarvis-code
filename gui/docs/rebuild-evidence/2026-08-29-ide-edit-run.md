# 2026-08-29 — IDE edit + run + native IdeFileService

## What
IDE steps 2–4 on top of the read-only viewer:
- **Highlight** (step 2): dependency-free tokenizer (keyword/string/number/comment) rendered as a highlight `<pre>` under a transparent `<textarea>` overlay.
- **Edit + save** (step 3): editable editor with local drafts + dirty marker + Save (⌘S) → `ide.save` → native atomic write, traversal/symlink guarded, confined to the project root.
- **Run** (step 4): Run on `.py/.sh/.js/.ts` → `ide.run` → the NATIVE service maps extension→interpreter and runs inside the project root; output + exit code stream back via `ide.runResult`. Renderer sends only a node id — never a shell string (BAN-001).

## Files
- `macos/Sources/JarvisCodeApp/IdeFileService.swift` (new): project-scoped tree walk (ignored dirs, depth cap), bounded read (1 MB, UTF-8 else readonly), atomic guarded write, extension→interpreter run inside the project root.
- `HostContracts.swift`: hostContractVersion 13→14; ide.tree.refresh/open/save/run + nodeId/documentId decode.
- `NativeHostController.swift`: inject IdeFileService; handle the 4 commands (off-main, project-scoped, main-thread scope re-check); ide.tree/document/runResult emitters.
- Renderer: `src/app/ide/IdeView.tsx` (Astryx SideNav tree + TabList editors + overlay editor + run pane), `ide-state` reducer.

## Verification
- typecheck / lint / vitest (ide reducer + full suite, 59) green.
- `swiftc -parse` clean on IdeFileService.swift, HostContracts.swift, NativeHostController.swift.
- Full `swift build` sandbox-blocked (same as prior native notes).
- Preview: highlight overlay + run output pane render (hl:true, run:true).

## Open (build-env / runtime)
- Real filesystem tree + read/write/run against a running host (opaque-id map, atomic write, interpreter availability).
- ide.save re-emit currently uses a placeholder name/language on the echo — the live host should re-read for the exact metadata.
- `IdeFileService` unit tests (tree walk, path guard, run mapping).
