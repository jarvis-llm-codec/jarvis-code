# Plan: Embedded IDE + Agent Browser (tabbed)

Status: **IMPLEMENTED — IDE steps 1-4 + Browser steps 5-6 landed on feature/ui-ide-browser (native swiftc -parse only; full build+.app gated).**

Two tabbed surfaces requested: a VSCode-like embedded IDE (read / edit /
execute files) and an embedded browser (the kind an AI model drives). Both
touch this project's hard rules, so the plan draws the safe boundary first.

## Governing rules (why the boundary is where it is)

- **Capital rule:** a control is live only if a typed Host Contract command/event
  backs it; otherwise it renders `unavailable` / `planned` / `beta`. No faked
  editors or consoles.
- **BAN-001:** the renderer must never compose/execute shell. Execution goes
  through the runtime (`runtime.bash`), never a renderer-built command string.
- **BAN-002:** the renderer must never let active content (HTML/SVG/PDF) run
  inside the app's WKWebView from an artifact path. Preview is escaped text /
  metadata today.
- **Trust boundary:** the native host owns the filesystem, processes, and the
  browser engine. The renderer references files by **opaque id**, never a path
  it can read or write directly.

Both features fit as new `WorkspaceTab.kind`s (the tab model already carries
`kind` + `viewMode`; agent tabs use it for chat/raw). No new tab machinery.

---

## Part 1 — Embedded IDE

VSCode-like, but honest: read is easy, edit is native-mediated, **execute is
runtime-mediated (never renderer shell).**

### Contract (new domain `ide.*`, Host Contract v13 → v14)

Types:
- `IdeFileNode { id, name, kind: "file"|"dir", childrenLoaded?, language? }` — a
  file-tree node keyed by opaque id (never a path).
- `IdeDocument { id, name, language, text, truncated, readonly, byteSize }` — an
  opened document's content, resolved native-side.
- `IdeRunResult` — reuse `RuntimeBashResult` shape (output/exitCode/cancelled/truncated).

Commands:
- `ide.tree.refresh { projectId }` → native walks the selected project root
  (respecting `.gitignore`, size caps) and emits the tree.
- `ide.open { projectId, nodeId }` → native reads the file (bounded, e.g. 1 MB),
  returns `IdeDocument`. Binary → `readonly` metadata only.
- `ide.save { projectId, documentId, text }` → **native writes** the file
  (atomic, path resolved from the opaque id inside the project root; refuses
  traversal/symlink escape — same discipline as GitReviewService). The renderer
  never sends a path.
- `ide.run { projectId, threadId, nodeId }` → **does NOT run anything itself.**
  It resolves the node to a language-appropriate command *native-side* (e.g.
  `python3 <file>` for `.py`) and dispatches it through the existing
  `runtime.bash` path so BAN-001 holds. Output streams back as the bash result.

Events:
- `ide.tree { projectId, roots: IdeFileNode[] }`
- `ide.document { projectId } & IdeDocument`
- `ide.runResult { projectId, threadId } & RuntimeBashResult`

### Renderer
- New `WorkspaceTab.kind = "ide"`; opening a file (from the file tree or an
  agent's file reference) opens/focuses an IDE tab.
- Layout: file tree (left) + editor (center). Editor is a **controlled
  textarea/code component** bound to `IdeDocument.text`; edits are local until
  Save (`ide.save`). Syntax highlighting by `language` (md/txt/json/py/ts/… via
  a lightweight highlighter — presentation only).
- A **Run** affordance on runnable files (.py first, per the user's test case):
  calls `ide.run`; output shows in an attached output pane fed by
  `ide.runResult`. Run is disabled unless a runtime is ready (it *is* the runtime).
- `readonly` documents (binary/oversize) show a metadata card, no editor.

### Native (Swift) — `IdeFileService`
- Tree walk of the selected project root, opaque-id ↔ path map kept native-side.
- Bounded read; atomic write with traversal/symlink guard (reuse the
  GitReviewService path-safety idiom).
- `ide.run`: map extension → interpreter command, dispatch via the runtime
  supervisor's bash path. **No direct process spawn from renderer input.**

### What stays `planned` (no safe contract yet)
- Arbitrary in-editor terminal (a general REPL) — only file-scoped `ide.run`
  is safe now; a full terminal needs its own PTY contract + guardrails.
- Multi-root / external-folder editing outside the registered project.
- LSP / autocomplete / debugging.

### Honesty
- Read + edit + file-scoped run are live (contract-backed).
- Execution is visibly "via runtime" — the IDE never claims its own shell.

---

## Part 2 — Agent Browser

"The browser an AI model drives" — the model/agent navigates and the app shows
the result, exactly like the browser tooling used to build this. The renderer
does **not** get a general un-sandboxed web engine (BAN-002); the native host
owns a **sandboxed** WKWebView and the renderer references it by tab id.

### Contract (new domain `browser.*`, part of v14)

Types:
- `BrowserPage { tabId, url, title, loading, canGoBack, canGoForward, faviconDataUrl? }`

Commands:
- `browser.open { url }` → native opens (or focuses) a sandboxed WKWebView tab.
  URL validated native-side (scheme allowlist; loopback/dev-server allowed for
  local preview, per the web-preview workflow we already use).
- `browser.navigate { tabId, url }`, `browser.back { tabId }`,
  `browser.forward { tabId }`, `browser.reload { tabId }`, `browser.close { tabId }`.

Events:
- `browser.page { } & BrowserPage` — page state (url/title/loading/nav).

### Renderer
- New `WorkspaceTab.kind = "browser"`; a browser tab shows a chrome bar
  (url/back/forward/reload) + the **native webview surface** (the renderer draws
  the chrome; the actual page is rendered by the host's sandboxed WKWebView
  positioned under the tab, never an iframe the renderer controls).
- Agent-driven: when the agent/runtime navigates (research result, a local
  preview URL it started), the host opens a browser tab and streams
  `browser.page` — matching "AI models' default browser" behavior.

### Native (Swift) — `BrowserService`
- One sandboxed `WKWebView` per browser tab, JS enabled but isolated
  (no file:// to project, no bridge to the host controller), navigation
  delegate enforcing the scheme allowlist.
- Emits `browser.page` on load/title/nav changes.

### What stays `planned`
- Arbitrary extensions / devtools.
- Cookie/session sharing with the user's real browser (that's the attach-mode
  territory, out of scope here).

### Honesty
- Open / navigate / local-preview are live once the native webview lands.
- Until the native `BrowserService` compiles + runs (build-env gated), the
  browser tab renders a `beta` state that shows the target URL + an "Open
  externally" action (the existing `inspector.openExternal`), never a fake page.

---

## Rollout (small, verifiable steps)

1. **IDE contract v14** (types + `ide.*` commands/events) + reducer + preview mock. Renderer gate.
2. **IDE tab UI** — file tree + read-only viewer with syntax highlight (md/txt/json/py/ts). Screenshot.
3. **IDE edit** — controlled editor + `ide.save`; native `IdeFileService` write (atomic, guarded).
4. **IDE run** — `ide.run` → `runtime.bash` routing; output pane. (.py first.)
5. [DONE] **Browser contract** (`browser.*`) + reducer + preview mock; browser tab chrome + `beta`/openExternal fallback.
6. [DONE] **Native services** (`IdeFileService`, `BrowserService`) — build-env gated; `swiftc -parse` here, full build + `.app` acceptance recorded in rebuild-evidence.

Every step: `npm run typecheck && npm run lint && npx vitest run` green + a
preview screenshot before commit; native gets `swiftc -parse` (full `swift build`
is sandbox-blocked in this env — see `docs/BUILD_VERIFICATION_CHECKLIST.md`).

## Verification of the safe boundary
- IDE never sends a path or a shell string; execute is `runtime.bash` only.
- Browser is a native sandboxed webview by tab id; no renderer-controlled active content from an artifact path.
- Both are new `WorkspaceTab.kind`s; no bypass of the tab/trust model.
