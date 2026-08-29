# macOS Jarvis Code Desktop Vertical Slice Plan

> Status: approved by the user's instruction to complete all recommended steps, with the platform rule resolved in favor of macOS because the Windows/Tauri branch is materially heavier.

**Goal:** Ship a buildable macOS AppKit/WKWebView development app that uses a shared React + Astryx renderer and exercises project selection → Jarvis RPC start → prompt → streamed message/tool state → result/stop.

**Architecture:** A native AppKit host implements Host Contract v1 and owns runtime processes. The React renderer consumes only contract events and normalizes raw Jarvis JSONL into a task timeline. The same contract is the acceptance boundary for a future Tauri 2 Windows adapter.

**Stack:** Swift 6/AppKit/WebKit, React 19, TypeScript, Vite, Astryx 0.1.4, StyleX 0.18.x, Vitest, Swift Testing/XCTest, shell packaging scripts.

---

## Task 1: Establish the repository and verified baseline

**Files:**
- Create: `.gitignore`
- Create: `README.md`
- Create: `package.json`
- Create: `tsconfig*.json`
- Create: `vite.config.ts`
- Create: `index.html`

**Steps:**
1. Initialize Git on `main`, commit the accepted product/design/architecture documents, and ignore `.worktrees/` before worktree creation.
2. Create `feature/macos-vertical-slice` in an isolated project-local worktree.
3. Pin React, Astryx, StyleX, Vite, TypeScript, Vitest, Testing Library, ESLint, and Prettier through `package-lock.json`.
4. Add scripts for `test`, `typecheck`, `lint`, `build`, `check`, `macos:build`, `macos:test`, and `macos:package`.
5. Verify the empty renderer baseline builds and tests.

## Task 2: Define and test Host Contract v1

**Files:**
- Create: `src/contracts/host-contract.ts`
- Create: `src/contracts/jarvis-rpc.ts`
- Create: `src/contracts/validators.ts`
- Test: `src/contracts/validators.test.ts`

**Steps:**
1. Write failing tests for supported command/event payloads, contract version rejection, malformed messages, and unknown runtime events.
2. Define discriminated TypeScript unions matching `docs/architecture.md` and the installed Jarvis RPC protocol.
3. Add narrow runtime validators at the untrusted native bridge boundary.
4. Verify contract tests pass and malformed input fails closed.

## Task 3: Build the normalized task-state reducer test-first

**Files:**
- Create: `src/features/task/task-state.ts`
- Create: `src/features/task/task-reducer.ts`
- Test: `src/features/task/task-reducer.test.ts`

**Steps:**
1. Write failing reducer tests for start/ready, prompt acknowledgement, in-place assistant streaming, tool start/update/end, result, extension request, abort, runtime failure, and stale-project event rejection.
2. Implement immutable normalization with stable timeline IDs.
3. Preserve raw payloads for the inspector without letting them define primary presentation.
4. Verify reducer tests pass.

## Task 4: Create the native bridge and development fallback

**Files:**
- Create: `src/platform/native-bridge.ts`
- Create: `src/platform/mock-bridge.ts`
- Test: `src/platform/native-bridge.test.ts`

**Steps:**
1. Write tests for command IDs, host readiness, subscriptions, timeout/error propagation, and cleanup.
2. Implement WKScriptMessageHandler transport with a fixed `jarvisHost` channel.
3. Implement a deterministic browser-only mock that runs the same event sequence for development and tests.
4. Ensure production never silently falls back to mock runtime.

## Task 5: Build the Jarvis design-system wrapper and shell

**Files:**
- Create: `src/design-system/*`
- Create: `src/styles/tokens.css`
- Create: `src/styles/global.css`
- Create: `src/app/App.tsx`
- Create: `src/app/AppShell.tsx`
- Create: `src/components/icons.tsx`
- Create: `src/features/projects/ProjectSidebar.tsx`
- Create: `src/features/task/TaskTimeline.tsx`
- Create: `src/features/task/TaskComposer.tsx`
- Create: `src/features/inspector/Inspector.tsx`
- Test: focused component tests for composer gating, keyboard submission, runtime states, event updates, and inspector disclosure.

**Steps:**
1. Wrap Astryx Button/IconButton/TextArea/Status primitives behind Jarvis components; do not spread beta APIs through product components.
2. Implement the DESIGN.md token system and reduced-motion/focus behavior.
3. Build the responsive sidebar + timeline + contextual inspector shell.
4. Connect the shell to the reducer and bridge.
5. Implement loading, empty, streaming, tool, error, stopped, and runtime-missing states.
6. Verify component tests, type checking, lint, and production build.

## Task 6: Implement the macOS host core test-first

**Files:**
- Create: `macos/Package.swift`
- Create: `macos/Sources/JarvisCodeApp/HostContracts.swift`
- Create: `macos/Sources/JarvisCodeApp/RuntimeLineDecoder.swift`
- Create: `macos/Sources/JarvisCodeApp/RuntimeSupervisor.swift`
- Probe: `macos/Verification/main.swift`

**Steps:**
1. Write failing Swift tests for command decoding, project validation, fragmented JSONL, runtime discovery, state transitions, and graceful termination.
2. Implement Codable contract types with explicit discriminator handling.
3. Implement strict incremental JSONL framing and separate stderr diagnostics.
4. Discover the installed runtime without mutating it.
5. Launch Jarvis RPC with argument arrays and the selected project as the child working directory; never pass user values through a shell.
6. Verify Swift tests pass.

## Task 7: Implement the AppKit/WKWebView adapter

**Files:**
- Create: `macos/Sources/JarvisCodeApp/main.swift`
- Create: `macos/Sources/JarvisCodeApp/NativeHostController.swift`
- Create: `macos/Sources/JarvisCodeApp/ProjectAccessStore.swift`

**Steps:**
1. Create a native window, titlebar, menu commands, and WKWebView configured for the bundled renderer.
2. Expose only the fixed `jarvisHost` message handler and dispatch host events on the main actor.
3. Use NSOpenPanel for project selection and NSWorkspace for explicit external links.
4. Deny arbitrary navigation, file access outside bundled resources, and generic command execution.
5. Terminate the runtime on app exit and surface unexpected exits to the renderer.
6. Verify Swift build plus contract integration tests.

## Task 8: Add deterministic build and packaging foundations

**Files:**
- Create: `scripts/build-macos-app.sh`
- Create: `scripts/verify-macos-bundle.sh`
- Create: `scripts/verify-native-contracts.sh`
- Create: `macos/Resources/Info.plist`

**Steps:**
1. Build renderer and Swift executable from a clean checkout.
2. Assemble `Jarvis Code.app` with renderer assets, metadata, icon placeholder policy, and ad-hoc development signing.
3. Keep the installed Jarvis runtime external for the first slice; validate and report its location at runtime.
4. Add bundle structure, plist, codesign, and executable smoke checks.
5. Document Developer ID/notarization and universal-binary work as release gates, not completed claims.

## Task 9: Verification and review

**Commands:**
- `npm ci`
- `npm run check`
- `npm run macos:package`
- `npm run macos:verify-bundle`
- `git diff --check`
- `git status --short`

**Review lenses:**
- contract correctness and unknown-event behavior;
- process lifecycle/orphan prevention;
- bridge/navigation security;
- product-state honesty (no fake runtime controls);
- accessibility and keyboard behavior;
- future Tauri adapter portability.

Do not claim Windows support, production signing, notarization, bundled runtime installation, or Herdr integration in this milestone.
