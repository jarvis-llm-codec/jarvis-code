# 2026-08-17 Rebuild Verification Record

> **Evidence only:** this record proves selected static/build/package checks and records open gaps. It does not establish product completion, real runtime readiness, visual acceptance, or user acceptance. Interpret it through [`../PRODUCT_MASTER_PLAN.md`](../PRODUCT_MASTER_PLAN.md).

## Scope

- Repository: `/Users/andrewkim/jarvis_workspace/jarvis-code-gui-astryx`
- Rebuild scope: shared renderer greenfield slice with preserved native/runtime/contract boundaries
- Generated artifacts and legacy renderer deletion were performed only after the behavior evidence freeze documented in `2026-08-17-renderer-freeze.md`.
- Existing user changes were preserved; no `git reset`, `git checkout`, or `git clean` was used.

## Fresh command results

| Check | Result | Evidence |
| --- | --- | --- |
| `npm run test` | PASS | 17 files, 98 tests |
| `npm run typecheck` | PASS | TypeScript project build completed |
| `npm run lint` | PASS | ESLint completed with `--max-warnings=0` |
| `npm run build` | PASS | Vite bundle, inline renderer, and WKWebView compatibility verification |
| `npm run macos:test` | PASS | Native host persistence/session probe passed |
| `npm run macos:build` | PASS | Swift native build completed |
| `npm run macos:package` | PASS | Packaged `artifacts/Jarvis Code.app` created |
| `npm run macos:verify-bundle` | PASS | App bundle and renderer bundle verified |
| `npm run test:capability-matrix` | PASS | 6 tests passed |
| `git diff --check` | PASS | No whitespace errors reported |

The test runner emitted Node warnings because `--localstorage-file` was provided without a valid path. The test command still exited successfully; the warnings were not test failures.

## Finder launch smoke

The newly built app was launched with:

```text
open 'artifacts/Jarvis Code.app'
```

The command returned successfully. After a short wait, the new executable was present:

```text
/Users/andrewkim/jarvis_workspace/jarvis-code-gui-astryx/artifacts/Jarvis Code.app/Contents/MacOS/JarvisCodeDesktop
```

This proves the packaged native process can be launched. It does not by itself prove that the external Jarvis runtime was discovered, that `host.ready` arrived, or that a prompt completed through the real CLI process.

## Visual verification

The preview renderer was checked before and after the layout correction. The main shell previously allocated an empty fourth grid row when no command error was present. It now uses a column flex layout with the workspace taking the remaining height; the computed DOM showed the header, status, workspace, timeline, and composer occupying the main track without the previous empty-row gap.

The Pencil screenshot renderer displayed the preview as a repeated tile in its screenshot output. This was treated as a screenshot-tool rendering artifact, not as evidence that the product intentionally renders four copies. The computed DOM/layout inspection was used for the layout conclusion. Packaged fixed-viewport screenshots remain an open QA item.

## Remaining gaps

- packaged Finder session reaching `host.ready`
- runtime discovery in Finder's environment and external CLI start/ready
- project choose/persistence and prompt → stream → stop → restart through the packaged app
- direct observation of the actual WKWebView bridge event path
- packaged screenshots at 1180×760, 760×540, and narrow width
- Windows WinUI 3/WebView2 parity

## Recovery reference

The pre-deletion renderer and contract sources were backed up at:

`/private/tmp/jarvis-rebuild-backup-20260817/`
