# Jarvis Code Desktop Architecture (legacy reference)

> **Reference snapshot, not current authority.** Use
> [`CURRENT_ARCHITECTURE.md`](CURRENT_ARCHITECTURE.md) for the current
> architecture and contract version. This file is retained for provenance;
> older examples, including `contractVersion: 9`, are historical.

## Decision summary

Jarvis Code Desktop is macOS-first.

- Native shell: AppKit + WKWebView
- Renderer: React 19 + TypeScript + Astryx + StyleX
- Runtime transport: supervised `jarvis --mode rpc` subprocess over newline-delimited JSON
- Workspace authority: native versioned project/thread store + per-project security-scoped bookmarks
- Windows: selected WinUI 3 + C#/.NET + WebView2 native host direction; no Electron plan

The renderer can change without changing the runtime protocol, and the later Windows WinUI 3 host must implement the same versioned host contract.

## Runtime shape

```text
AppKit application
├─ window/menu/lifecycle ownership
├─ WKWebView renderer
├─ versioned script-message bridge
├─ native project picker + versioned WorkspaceStore
│  ├─ per-project security-scoped bookmarks
│  ├─ durable thread/session metadata and approval policy
│  └─ selected project/thread ownership
├─ GitReviewService
│  ├─ scopes Git commands to the selected bookmarked repository root
│  ├─ emits bounded structured status/diff snapshots
│  └─ performs confirmed exact-path reverts
├─ ArtifactPreviewService
│  ├─ derives current non-deleted artifacts from native Git state
│  ├─ issues and revalidates opaque full-content IDs
│  └─ emits bounded text/image payloads or metadata-only states
└─ RuntimeSupervisor
   ├─ launches Jarvis for the selected thread
   ├─ restores the saved Jarvis session and message history
   ├─ enforces native Manual / Auto / Skip extension-request policy
   ├─ projects and mutates current-session model/effort settings
   ├─ writes JSON commands to stdin
   ├─ decodes JSON events from stdout
   └─ separates stderr and exit state

React renderer
├─ ProjectSidebar
├─ task Timeline
├─ sticky ChatComposer
├─ contextual Inspector with Review, Preview, and Session modes
├─ task reducer + isolated review/artifact reducers
└─ NativeBridge
```

## Host contract

`src/contracts/host-contract.ts` is the renderer-side source of truth. `macos/Sources/JarvisCodeApp/HostContracts.swift` validates the corresponding native commands.

Every renderer command includes:

```ts
{
  id: string;
  contractVersion: 9;
  type: string;
}
```

Implemented commands:

- `project.choose`, `project.select`, `project.rename`, `project.remove`, `project.reveal`
- `thread.create`, `thread.select`, `thread.setApprovalPolicy`
- `runtime.start`, `runtime.stop`, `runtime.prompt`, `runtime.abort`
- `runtime.respondToExtension`, `runtime.exportLog`
- `runtime.settings.refresh`, `runtime.settings.setModel`, `runtime.settings.setThinkingLevel`
- `review.refresh`, `review.revert`
- `artifact.refresh`, `artifact.load`, `artifact.reveal`, `artifact.open`
- `orchestration.refresh`, `inspector.openExternal`

Implemented native events:

- `host.ready`, `host.ack`, `host.error`
- `workspace.snapshot`, `review.snapshot`, `artifact.snapshot`, `artifact.preview`
- `runtime.status`, `runtime.settings`, `runtime.event`, `runtime.stderr`, `runtime.exit`

Runtime events carry both `projectPath` and opaque `threadId`. A full workspace snapshot carries native-owned IDs, canonical paths, availability, selection, session references, thread status, and each thread's durable approval policy.

The JavaScript adapter validates native events before they reach application state. Command promises resolve only on matching acknowledgements and reject on matching host errors or timeout.

## Project isolation

Project URLs, bookmarks, and project/thread relationships are native state, not renderer authority.

1. The user adds a directory with `NSOpenPanel`, or `WorkspaceStore` restores a saved project library and migrates the legacy single bookmark.
2. The host emits opaque project/thread IDs plus canonical display paths in `workspace.snapshot`.
3. Project and thread selection commands contain IDs only; the host resolves the selected project bookmark itself.
4. `runtime.start` must repeat the native-selected canonical path and selected thread ID.
5. The host rejects any mismatched path/thread, unavailable bookmark, or cross-project thread.
6. `RuntimeSupervisor` validates the directory, starts security-scoped access, and launches Jarvis with that directory as `currentDirectoryURL`.

The renderer has no filesystem or bookmark API. Removing a project removes only app metadata, not the folder or Jarvis session files.

## Native Git review authority

`GitReviewService` is a separate native seam from the Jarvis runtime. It invokes `/usr/bin/git` directly with argument arrays rather than a shell and accepts only the currently selected native project ID.

- The selected bookmarked folder must be the exact Git repository root.
- Porcelain status is parsed with NUL delimiters; paths are lexical project-relative paths that reject empty, absolute, `.`, `..`, and root `.git` components.
- Every Git path argument follows `--`; output, file count, and displayed file content are bounded.
- `review.snapshot` contains structured files, stable full-state fingerprints, hunks, line numbers, binary/truncation flags, and native project attribution.
- Accept is renderer-only ephemeral state keyed by a file fingerprint. It never stages, commits, writes, or invokes Git.
- Revert requires an AppKit warning confirmation. The native host resets/checks out only the selected tracked path from `HEAD`, or removes only the selected untracked regular file/symbolic link, then emits a fresh authoritative snapshot.
- Snapshots from a previously selected project are ignored by the review reducer.

## Native artifact preview authority

`ArtifactPreviewService` derives candidates from the same selected-project `GitReviewService.snapshot` used by Review. The renderer receives only metadata and opaque full-content fingerprint IDs until it requests one preview.

- Deleted changes are omitted; unchanged files are never browsed.
- Renderer commands contain `projectId` plus an opaque `artifactId`, never a filesystem path.
- Each load/open/reveal revalidates current changed-file membership and the full-content ID; stale or unknown IDs fail closed.
- Lexical containment rejects absolute paths, traversal, and `.git`; symbolic links remain metadata-only and cannot be opened.
- UTF-8 source/text formats render as escaped text. PNG, JPEG, GIF, and WebP render only below the native payload cap. Oversized images, PDFs, and unsupported formats remain metadata-only.
- Open and Reveal resolve the current catalog entry natively and hand the resulting URL to AppKit on the main thread.
- Artifact lists and previews are project/ID-scoped in the renderer, and prior preview content is cleared on a failed load.

HTML/SVG execution, unchanged-file browsing, artifact editing/history, memory inspection, and keyboard queue traversal remain outside this slice.

## Native approval authority

Approval policy is stored per thread in `WorkspaceStore` and passed into `RuntimeSupervisor` when that thread starts. The renderer may request a policy change only for the currently selected native project/thread pair; the native host validates the relationship, persists it, updates the live supervisor, and returns an authoritative workspace snapshot.

- Manual forwards confirm/select/input/editor requests unchanged for user input.
- Auto writes an affirmative response only for confirm requests. Select/input/editor remain manual, so native code never invents values.
- Skip writes a negative response for confirm and a cancellation for select/input/editor.
- Automatic responses are written before their request is emitted with `nativeResolution` audit metadata. Duplicate automatic request IDs are answered and emitted at most once.
- If the automatic write fails, the original request is forwarded without resolution metadata and `host.error` reports the failure, preserving a manual recovery path.

## Native runtime-settings authority

Model and effort controls are current-session capabilities, not app-owned preferences. `RuntimeSupervisor` fetches `get_state` and `get_available_models`, projects them into a bounded `runtime.settings` snapshot, and emits that snapshot only with the project path and thread ID captured at launch.

- The renderer submits provider/model IDs or a fixed thinking level only for the selected native project/thread pair.
- Native code rejects stale scope, unknown catalog entries, unsupported effort levels, concurrent mutations, and commands issued before the runtime is ready.
- A mutation is not acknowledged until Jarvis accepts it and a follow-up `get_state` returns an authoritative snapshot.
- Failed mutations emit a command-correlated host error and keep the last known-good snapshot; model and effort are not duplicated into `WorkspaceStore`.
- Supported effort options are conservative: non-reasoning or ambiguous models expose Off only, while an explicit `thinkingLevelMap` enables only its recognized levels.

## Jarvis RPC adaptation

The host translates renderer commands to Jarvis RPC commands:

```text
thread restore             → {"type":"switch_session","sessionPath":"..."}
thread hydrate             → {"type":"get_state"} + {"type":"get_messages"}
runtime.prompt (ready)     → {"type":"prompt","message":"..."}
runtime.prompt (busy)      → {"type":"prompt","message":"...","streamingBehavior":"steer"|"followUp"}
runtime.abort              → {"type":"abort"}
runtime.respondToExtension → {"type":"extension_ui_response", ...}
runtime settings catalog    → {"type":"get_available_models"}
runtime settings state      → {"type":"get_state"}
model mutation              → {"type":"set_model","provider":"...","modelId":"..."}
effort mutation             → {"type":"set_thinking_level","level":"..."}
automatic policy decision → {"type":"extension_ui_response", confirmed|cancelled}
```

A runtime is not reported ready until session switch, state lookup, and message hydration succeed. Model-catalog hydration is recoverable and may leave only the settings controls unavailable. The `get_state` response persists Jarvis session identity/path back to the selected thread. First prompt text becomes the durable thread/session name.

Runtime events retain the project path and thread ID captured at process launch. They are not attributed through current selection, which prevents late events from an old process contaminating another project or thread.

The reducer currently models:

- `agent_start` / `agent_end`
- `message_update`
- `tool_execution_start` / `tool_execution_update` / `tool_execution_end`
- RPC `response` acknowledgements and failures
- `extension_ui_request`
- `queue_update` with atomic selected-scope steering and follow-up arrays

Unknown runtime events are preserved as diagnostics rather than silently discarded.

## Process lifecycle

`RuntimeSupervisor` owns one `Process` at a time.

- Selecting another project/thread or starting a new runtime stops the previous process first.
- Readability handlers decode complete newline-delimited frames while retaining partial data.
- Termination callbacks use process identity checks, so an old callback cannot clear a replacement process.
- Expected host stops and unexpected process exits are emitted separately.
- App termination stops the supervised runtime; a persisted `running` marker is normalized to `idle` on the next launch so the user can explicitly resume.
- If graceful termination takes too long, the process receives `SIGKILL` after 1.5 seconds.

## Renderer design system

Application UI imports wrappers from `src/design-system/`, not Astryx packages directly. The wrapper layer currently exposes buttons, text fields, textarea/composer behavior, status indicators, theme setup, and Jarvis-specific tokens.

This keeps the application genuinely Astryx-based while limiting beta-package churn to a small seam.

## Packaging

`npm run macos:package`:

1. builds the renderer;
2. copies `dist/` into the Swift package resource directory;
3. creates a release Swift build;
4. assembles `artifacts/Jarvis Code.app`;
5. applies ad-hoc signing when `codesign` is available;
6. verifies bundle structure, plist validity, signature, renderer entry point, and Mach-O executable.

Release signing, notarization, DMG/PKG creation, and an updater are deliberately outside this slice.

## Next architectural seams

1. Runtime-derived artifact provenance/history and sandboxed HTML/SVG preview.
2. Worktree/worker execution ownership and simultaneous runtime policy.
3. Automatic runtime reconnection beyond the implemented explicit interrupted-session recovery.
4. Release hardening: accessibility, long-running performance, Developer ID, notarization, distribution, and rollback.
5. A Windows WinUI 3 + WebView2 host scaffold implementing Host Contract v9 before porting native services.
