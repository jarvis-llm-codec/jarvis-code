# Windows WinUI 3 Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the deferred Tauri 2 Windows proof with a staged WinUI 3 + WebView2 host path while preserving the shared React/Astryx renderer and Host Contract v9.

**Architecture:** macOS and Windows are sibling native hosts implementing the same versioned Host Contract. The Windows path starts with contract fixtures and docs that are verifiable on macOS, then adds a WinUI 3 C# host scaffold and Windows-only packaging/runtime checks on a Windows machine.

**Tech Stack:** React 19, TypeScript, Astryx, Vite, Vitest, AppKit/WKWebView, WinUI 3, C#/.NET, WebView2, Jarvis RPC JSONL, MSIX.

---

## File map

- Modify `README.md`: public platform direction and requirements.
- Modify `ROADMAP.md`: Milestone 7 becomes WinUI 3 migration/proof instead of Tauri 2.
- Modify `docs/architecture.md`: architecture diagrams and next seams name WinUI 3/WebView2.
- Modify `docs/implementation-status.md`: platform decision reflects current WinUI direction.
- Create `docs/superpowers/specs/2026-07-14-windows-winui-migration-design.md`: approved design and risk boundaries.
- Create `docs/windows/host-contract-v9-fixtures.json`: Windows-shaped contract commands/events and Windows-only verification commands.
- Create `src/contracts/windows-contract-fixtures.test.ts`: macOS-runnable contract fixture validation.
- Future create `windows/JarvisCode.WindowsHost.sln`: WinUI 3 solution, only on a Windows machine.
- Future create `windows/src/JarvisCode.WindowsHost/`: C# host, WebView2 bridge, runtime supervisor.
- Future create `windows/scripts/*.ps1`: Windows build, WebView2, runtime, MSIX, and signature verification scripts.

## Task 1: Initial alignment with WinUI 3 and Host Contract v8 (historical)

**Files:**
- Modify: `README.md`
- Modify: `ROADMAP.md`
- Modify: `docs/architecture.md`
- Modify: `docs/implementation-status.md`
- Create: `docs/superpowers/specs/2026-07-14-windows-winui-migration-design.md`

- [x] **Step 1: Inspect current platform claims**

Run:

```bash
rg -n "Tauri|tauri|Windows|WinUI|WebView2|MSIX|Herdr|Electron" README.md ROADMAP.md docs JARVIS.md
```

Expected: existing docs still mention Tauri 2 / Herdr Windows proof and no Electron.

- [x] **Step 2: Write design spec**

Create `docs/superpowers/specs/2026-07-14-windows-winui-migration-design.md` with these required sections: Decision, Product architecture, What carries over from macOS, What must be new on Windows, Technology constraints, Migration phases, Test strategy, Risks and mitigations, Reality check.

- [x] **Step 3: Replace obsolete contract wording**

Change docs to say Windows uses WinUI 3 + C#/.NET + WebView2 as the selected direction and that the shared Host Contract is v8 where supported. Keep Electron explicitly excluded. Keep future Windows build validation marked Windows-only.

- [x] **Step 4: Check for stale contract assumptions**

Run:

```bash
 rg -n "Host Contract v8|contractVersion: 8|v8-fixtures|Tauri|tauri|Herdr|WinUI|WebView2|MSIX|Electron" README.md ROADMAP.md docs JARVIS.md src
```

Expected at initial execution: Windows migration docs point at Host Contract v8, and any v6 references are historical only.

## Task 2: Add macOS-runnable Windows contract fixtures using TDD (historical v8 execution)

**Files:**
- Create: `src/contracts/windows-contract-fixtures.test.ts`
- Create: `docs/windows/host-contract-v8-fixtures.json`

- [x] **Step 1: Write failing fixture test**

Create `src/contracts/windows-contract-fixtures.test.ts` that reads `docs/windows/host-contract-v8-fixtures.json`, checks `contractVersion` equals `HOST_CONTRACT_VERSION`, checks Windows host metadata equals WinUI 3/WebView2 bridge shape, validates the Windows-ready `host.ready` event, validates every command with `parseHostCommand`, validates every event with `parseHostEvent`, and asserts the Windows-only verification checklist and path-risk notes.

- [x] **Step 2: Run focused test and verify RED**

Run:

```bash
npm run test -- src/contracts/windows-contract-fixtures.test.ts
```

Expected: FAIL with `ENOENT` for missing `docs/windows/host-contract-v8-fixtures.json`.

- [x] **Step 3: Add minimal fixture JSON**

Create `docs/windows/host-contract-v8-fixtures.json` with `host.ready` platform `windows`, Windows-shaped project paths, native-owned IDs/authority notes, runtime settings event, orchestration snapshot, artifact snapshot, and command examples for project select, runtime start, settings refresh/mutation, log export, approval policy, review, artifact, orchestration, and external handoff.

- [x] **Step 4: Run focused test and verify GREEN**

Run:

```bash
npm run test -- src/contracts/windows-contract-fixtures.test.ts
```

Expected: PASS.

Historical note: Tasks 1–2 were executed against v8. The shared contract and fixture were intentionally upgraded and renamed to v9 in the 2026-07-17 steering slice; future Windows host work below must implement v9.

## Task 3: Full current-platform verification

**Files:**
- No new production files.

Historical branch result at `af27a24`: renderer tests, typecheck, lint, and production build completed, but the native macOS gate failed because the local Swift SDK/toolchain cache did not match. Therefore that branch did **not** complete `npm run check`, and packaging was not a valid follow-on claim. Fresh verification on integration commit `fc590ce` superseded that partial result: 113 Vitest tests, 4 capability-matrix tests, typecheck, lint, production build, native macOS probes, and Swift build passed.

- [x] **Step 1: Run full check on the integrated branch**

Run:

```bash
npm run check
```

Expected: Vitest, TypeScript, ESLint, production build, native macOS contract probe, and Swift build all pass. Do not mark this step complete from partial subcommand results.

- [x] **Step 2: Run packaging checks only after the full check passes**

Run:

```bash
npm run macos:package
npm run macos:verify-bundle
codesign --verify --deep --strict "artifacts/Jarvis Code.app"
git diff --check
```

Result on integration commit `fc590ce`: all commands exited 0 and `artifacts/Jarvis Code.app` passed strict deep codesign verification. These macOS results cannot establish WinUI build, WebView2, Windows path authority, MSIX, or Windows signing verification.

## Task 4: Windows machine scaffold, later

**Files:**
- Future create: `windows/JarvisCode.WindowsHost.sln`
- Future create: `windows/src/JarvisCode.WindowsHost/JarvisCode.WindowsHost.csproj`
- Future create: `windows/src/JarvisCode.WindowsHost/MainWindow.xaml`
- Future create: `windows/src/JarvisCode.WindowsHost/MainWindow.xaml.cs`
- Future create: `windows/src/JarvisCode.WindowsHost/HostContract.cs`
- Future create: `windows/src/JarvisCode.WindowsHost/RuntimeSupervisor.cs`
- Future create: `windows/tests/JarvisCode.WindowsHost.Tests/PathAuthorityTests.cs`
- Future create: `windows/tests/JarvisCode.WindowsHost.Tests/RuntimeSupervisorTests.cs`
- Future create: `windows/scripts/Verify-WebView2Runtime.ps1`
- Future create: `windows/scripts/Verify-JarvisRuntime.ps1`
- Future create: `windows/scripts/Package-MSIX.ps1`
- Future create: `windows/scripts/Verify-MSIXSignature.ps1`

- [ ] **Step 1: Create WinUI 3 solution on Windows**

Run on Windows only:

```powershell
dotnet new sln -n JarvisCode.WindowsHost -o windows
dotnet new winui -n JarvisCode.WindowsHost -o windows/src/JarvisCode.WindowsHost
dotnet sln windows/JarvisCode.WindowsHost.sln add windows/src/JarvisCode.WindowsHost/JarvisCode.WindowsHost.csproj
```

Expected: solution and project build with installed Windows App SDK templates.

- [ ] **Step 2: Add WebView2 bridge and `host.ready` smoke test**

Implement a minimal `MainWindow` with WebView2 loading packaged renderer assets and sending:

```json
{"type":"host.ready","contractVersion":9,"platform":"windows"}
```

Expected: renderer accepts the event through shared validators.

- [ ] **Step 3: Implement native authority conformance tests before filesystem or process actions**

Write C# host tests that prove all requirements pinned by `nativeConformanceRequired` in `docs/windows/host-contract-v9-fixtures.json`:

- a renderer-provided `projectPath` is treated only as a request and is rejected unless it resolves inside the native-selected project;
- drive-letter case is normalized before containment comparison;
- UNC roots are rejected by default or matched against an explicit native allowlist;
- `..` traversal, junction escapes, and symlink escapes are rejected;
- long-path support does not bypass containment;
- the supervised Jarvis process tree is attached to and terminated through a Windows Job Object.

Expected: tests fail before C# authority enforcement exists, then pass without moving filesystem/process authority into the renderer or shared TypeScript parser.

- [ ] **Step 4: Add Windows verification scripts**

Create scripts matching `docs/windows/host-contract-v9-fixtures.json`:

```powershell
dotnet build windows/JarvisCode.WindowsHost.sln -c Release
windows/scripts/Verify-WebView2Runtime.ps1
windows/scripts/Verify-JarvisRuntime.ps1
windows/scripts/Package-MSIX.ps1 -Configuration Release
windows/scripts/Verify-MSIXSignature.ps1
```

Expected: each script exits non-zero on missing SDK/runtime/signing prerequisites and prints a specific remediation message.

## Self-review checklist

- [x] Spec covers why automatic macOS-to-Windows migration is not realistic.
- [x] Spec separates shared renderer/contract/runtime from platform-specific host work.
- [x] Electron remains excluded.
- [x] Windows-only checks are listed but not claimed as run on macOS.
- [x] Plan includes TDD evidence for the macOS-runnable Windows fixture work.
- [x] Windows-ready `host.ready` semantics use platform `windows` and contract version 9.
- [x] Windows-only WinUI/MSIX/signing gates are explicit and macOS-unverifiable.
