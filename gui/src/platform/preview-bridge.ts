import {
  HOST_CONTRACT_VERSION,
  type AgentRole,
  type Attachment,
  type HostCommand,
  type IdeDocument,
  type IdeFileNode,
  type MemorySection,
  type MemorySectionField,
  type ProjectSummary,
  type RoleModelsSnapshot,
  type RuntimeModel,
  type ThreadSummary,
  type WorktreeSummary,
} from "../contracts/host-contract";
import { NativeBridge } from "./native-bridge";

// Preview-only picked-attachments fixture, mutated by attachments.* commands.
const previewAttachments: Attachment[] = [];

// Preview browser harness state (the real sandboxed WKWebView is native-owned).
const previewBrowserTabs: Record<string, string> = {};
let previewBrowserSeq = 1;
function previewTitleFor(url: string): string {
  try {
    const u = new URL(url);
    return u.hostname || url;
  } catch {
    return url;
  }
}

// Preview-only IDE fixtures: a small tree + a couple of readable docs.
const PREVIEW_IDE_TREE: IdeFileNode[] = [
  { id: "n-src", name: "src", kind: "dir", children: [
    { id: "n-main", name: "main.py", kind: "file", language: "python" },
    { id: "n-app", name: "app.ts", kind: "file", language: "typescript" },
  ] },
  { id: "n-readme", name: "README.md", kind: "file", language: "markdown" },
  { id: "n-pkg", name: "package.json", kind: "file", language: "json" },
];

const PREVIEW_IDE_DOCS: Record<string, IdeDocument> = {
  "n-main": { id: "d-main", name: "main.py", language: "python", text: "def main():\n    print(\"hello from Jarvis IDE\")\n\nif __name__ == \"__main__\":\n    main()\n", truncated: false, readonly: false, byteSize: 96 },
  "n-app": { id: "d-app", name: "app.ts", language: "typescript", text: "export function greet(name: string): string {\n  return `hi ${name}`;\n}\n", truncated: false, readonly: false, byteSize: 72 },
  "n-readme": { id: "d-readme", name: "README.md", language: "markdown", text: "# Jarvis Code\n\nEmbedded IDE preview.\n", truncated: false, readonly: false, byteSize: 40 },
  "n-pkg": { id: "d-pkg", name: "package.json", language: "json", text: "{\n  \"name\": \"jarvis-code\",\n  \"version\": \"0.1.0\"\n}\n", truncated: false, readonly: false, byteSize: 48 },
};

// Preview-only per-role model fixture (chat / subagent / encoder), mutated by
// runtime.roleModels.setModel so the harness controls round-trip in the harness.
const previewRoleModels: Record<AgentRole, { provider: string; id: string }> = {
  chat: { provider: "openai", id: "gpt-5.6-sol" },
  subagent: { provider: "openai", id: "gpt-5.4-mini" },
  encoder: { provider: "openai", id: "gpt-5.4-mini" },
};

const PREVIEW_ROLE_CATALOG: RuntimeModel[] = [
  { provider: "openai", id: "gpt-5.6-sol", name: "GPT-5.6 Sol", reasoning: true, supportedThinkingLevels: ["low", "medium", "high", "xhigh"] },
  { provider: "openai", id: "gpt-5.4-mini", name: "GPT-5.4 Mini", reasoning: true, supportedThinkingLevels: ["low", "medium", "high"] },
  { provider: "anthropic", id: "claude-opus-5", name: "Claude Opus 5", reasoning: true, supportedThinkingLevels: ["low", "medium", "high"] },
];

const PREVIEW_ROLE_META: Record<AgentRole, { variant: string; fallbackChain: { providers: string[]; model: string; variant?: string }[] }> = {
  chat: { variant: "medium", fallbackChain: [
    { providers: ["anthropic", "github-copilot"], model: "claude-opus-5", variant: "max" },
    { providers: ["openai", "openai-codex"], model: "gpt-5.6-sol", variant: "medium" },
  ] },
  subagent: { variant: "low", fallbackChain: [
    { providers: ["openai", "openai-codex"], model: "gpt-5.6-luna-fast", variant: "low" },
  ] },
  encoder: { variant: "low", fallbackChain: [
    { providers: ["openai"], model: "gpt-5.4-mini", variant: "low" },
  ] },
};

function previewRoleModelsSnapshot(): RoleModelsSnapshot {
  const roles: AgentRole[] = ["chat", "subagent", "encoder"];
  return {
    availableModels: PREVIEW_ROLE_CATALOG,
    applying: false,
    slots: roles.map((role) => {
      const sel = previewRoleModels[role];
      const meta = PREVIEW_ROLE_META[role];
      const model = PREVIEW_ROLE_CATALOG.find((m) => m.provider === sel.provider && m.id === sel.id);
      return {
        role,
        currentModel: model
          ? { provider: model.provider, id: model.id, name: model.name, reasoning: model.reasoning }
          : { provider: sel.provider, id: sel.id, name: sel.id, reasoning: true },
        variant: meta.variant,
        fallbackChain: meta.fallbackChain,
      };
    }),
  };
}

// Preview-only fixture bodies for the JARVIS.md sections, mutated by
// memory.updateSection so the editor round-trips in the harness.
const previewMemoryBodies: Record<MemorySectionField, string> = {
  NOW: "- Status: rebuilding the workspace shell; JLC memory view in progress.\n- Last verified: composer toolbar single-source (turn 8,842).\nNext: wire the memory inspector to the sidecar.",
  MAP: "- Shell: `src/app/JarvisWorkspace.tsx` + `jarvis-workspace.css`.\n- Contract: `src/contracts/host-contract.ts` (v11).",
  LAW: "- LAW-012: Runtime branch cloning must be serialized against new-session mutations.",
  BAN: "- BAN-001: Never execute renderer-composed shell commands for Git review.",
  HABIT: "- HABIT-001: When polishing the shell, borrow Orca only where it improves density.",
  WHY: "- macOS-first AppKit/WKWebView → reuses existing native direction; Windows proceeds separately.",
  OMM: "### OMM-001: Subagent file reads on a fresh clone\n- Mistake: delegated reads returned empty on the cloned repo.\n- Rule: read load-bearing files directly in the parent.",
  RAW: "- 2026-08-29 · analyzed jarvis-code JLC memory · files: memory_files.py, jarvis-jlc.ts.",
  DESIGN_BRIEF: "",
};

const MEMORY_SECTION_TITLES: Record<MemorySectionField, string> = {
  NOW: "NOW — Current Active Task",
  MAP: "MAP — Project Map and Symbol Index",
  LAW: "LAW — Learned Agent Warnings",
  BAN: "BAN — Forbidden Actions",
  HABIT: "HABIT — User and Project Preferences",
  WHY: "WHY — Why History Yells (Decision Rationale)",
  OMM: "OMM — Oh My Mistake (Failure Retrospectives)",
  RAW: "RAW — Raw Evidence Pointers",
  DESIGN_BRIEF: "Design Brief",
};

function previewMemorySections(): MemorySection[] {
  const order: MemorySectionField[] = ["NOW", "MAP", "LAW", "BAN", "HABIT", "WHY", "OMM", "RAW"];
  return order.map((field) => ({ field, title: MEMORY_SECTION_TITLES[field], body: previewMemoryBodies[field] }));
}


const previewProject: ProjectSummary = {
  id: "preview-project",
  path: "/Users/demo/jarvis_workspace/sample-project",
  name: "sample-project",
  available: true,
  lastOpenedAt: Date.now(),
};
const initialThread: ThreadSummary = {
  id: "preview-thread",
  projectId: previewProject.id,
  title: "Native bridge check",
  sessionId: "preview-session",
  sessionPath: "/Users/demo/.jarvis-code/sessions/preview.jsonl",
  approvalPolicy: "manual",
  status: "idle",
  createdAt: Date.now(),
  updatedAt: Date.now(),
};
const previewArtifact = {
  id: "preview-artifact",
  path: "reports/native-summary.md",
  kind: "text" as const,
  mimeType: "text/markdown",
  byteSize: 148,
};
const previewModel: RuntimeModel = {
  provider: "preview",
  id: "preview-model",
  name: "Preview model",
  reasoning: true,
  supportedThinkingLevels: ["minimal", "low", "medium", "high"],
};
const previewWorktree: WorktreeSummary = {
  id: "preview-worktree",
  path: previewProject.path,
  displayName: previewProject.name,
  head: "0123456789abcdef0123456789abcdef01234567",
  branch: "main",
  isDetached: false,
  isBare: false,
  isCurrentProject: true,
  runtimeOwnership: "selected",
  runtimeThreadId: initialThread.id,
  lockedReason: null,
  prunableReason: null,
};

export function createPreviewBridge(): NativeBridge {
  let stopped = false;
  let projects: ProjectSummary[] = [];
  let threads: ThreadSummary[] = [];
  let selectedProjectId: string | null = null;
  let selectedThreadId: string | null = null;
  let runtimeBusy = false;
  let steering: string[] = [];
  let followUps: string[] = [];

  const emit = (event: unknown, delay = 0) => {
    window.setTimeout(() => {
      if (!stopped) bridge.receive(event);
    }, delay);
  };
  const emitWorkspace = (delay = 0) => emit({
    type: "workspace.snapshot",
    projects,
    threads,
    selectedProjectId,
    selectedThreadId,
  }, delay);
  const scopeFor = (projectId: string | null, threadId: string | null) => ({
    projectPath: projects.find((project) => project.id === projectId)?.path ?? previewProject.path,
    threadId: threadId ?? initialThread.id,
  });
  const scope = () => scopeFor(selectedProjectId, selectedThreadId);

  const transport = {
    postMessage(command: HostCommand) {
      emit({ type: "host.ack", commandId: command.id });
      switch (command.type) {
        case "project.choose":
          projects = [previewProject];
          threads = [initialThread];
          selectedProjectId = previewProject.id;
          selectedThreadId = initialThread.id;
          emitWorkspace(80);
          break;
        case "project.select":
          selectedProjectId = command.projectId;
          selectedThreadId = threads.find((thread) => thread.projectId === command.projectId)?.id ?? null;
          emitWorkspace(40);
          break;
        case "project.remove":
          projects = projects.filter((project) => project.id !== command.projectId);
          threads = threads.filter((thread) => thread.projectId !== command.projectId);
          selectedProjectId = null;
          selectedThreadId = null;
          emitWorkspace(40);
          break;
        case "project.rename":
          projects = projects.map((project) => project.id === command.projectId ? { ...project, name: "renamed-project" } : project);
          emitWorkspace(40);
          break;
        case "project.reveal":
          break;
        case "thread.create": {
          const now = Date.now();
          const thread: ThreadSummary = {
            id: `preview-thread-${now}`,
            projectId: command.projectId,
            title: "New thread",
            approvalPolicy: "manual",
            status: "idle",
            createdAt: now,
            updatedAt: now,
          };
          threads = [...threads, thread];
          selectedThreadId = thread.id;
          emitWorkspace(40);
          break;
        }
        case "thread.select":
          selectedThreadId = command.threadId;
          selectedProjectId = threads.find((thread) => thread.id === command.threadId)?.projectId ?? selectedProjectId;
          emitWorkspace(40);
          break;
        case "thread.setApprovalPolicy":
          threads = threads.map((thread) =>
            thread.id === command.threadId && thread.projectId === command.projectId
              ? { ...thread, approvalPolicy: command.policy, updatedAt: Date.now() }
              : thread,
          );
          emitWorkspace(40);
          break;
        case "review.refresh":
        case "review.revert":
          emit({
            type: "review.snapshot",
            projectId: command.projectId,
            generatedAt: Date.now(),
            files: [],
          }, 20);
          break;
        case "artifact.refresh":
          emit({
            type: "artifact.snapshot",
            projectId: command.projectId,
            generatedAt: Date.now(),
            artifacts: [previewArtifact],
          }, 20);
          break;
        case "artifact.load":
          emit({
            type: "artifact.preview",
            projectId: command.projectId,
            artifactId: command.artifactId,
            kind: "text",
            mimeType: "text/markdown",
            byteSize: previewArtifact.byteSize,
            truncated: false,
            text: "# Native artifact\n\nThis preview is delivered through the development-only in-memory bridge.",
          }, 20);
          break;
        case "artifact.reveal":
        case "artifact.open":
          break;
        case "runtime.settings.refresh": {
          emit({
            type: "runtime.settings",
            ...scopeFor(
              projects.find((project) => project.id === command.projectId)?.id ?? command.projectId,
              command.threadId,
            ),
            currentModel: {
              provider: previewModel.provider,
              id: previewModel.id,
              name: previewModel.name,
              reasoning: previewModel.reasoning,
            },
            thinkingLevel: "medium",
            autoCompactionEnabled: true,
            availableModels: [previewModel],
          }, 20);
          break;
        }
        case "orchestration.refresh":
          emit({
            type: "orchestration.snapshot",
            projectId: command.projectId,
            threadId: command.threadId,
            generatedAt: Date.now(),
            worktrees: [{ ...previewWorktree, runtimeThreadId: command.threadId }],
          }, 20);
          break;
        case "accounts.detect": {
          // Preview harness: synthesize a scan result. Real detection is native-host owned.
          // The optimistic scan-requested action already flips scanning=true in the reducer,
          // so we emit only the final result snapshot.
          emit({
            type: "accounts.snapshot",
            scanning: false,
            scannedAt: Date.now(),
            accounts: [
              { provider: "anthropic", label: "Claude (Pro)", source: "claude-cli", credentialPath: "~/.claude/.credentials.json", registered: false, authKind: "oauth" },
              { provider: "openai", label: "Codex (ChatGPT)", source: "codex-auth", credentialPath: "~/.codex/auth.json", registered: false, authKind: "oauth" },
              { provider: "google", label: "gcloud ADC", source: "gcloud", credentialPath: "~/.config/gcloud", registered: true, authKind: "oauth" },
            ],
          }, 600);
          break;
        }
        case "accounts.register": {
          emit({
            type: "accounts.snapshot",
            scanning: false,
            scannedAt: Date.now(),
            accounts: [
              { provider: "anthropic", label: "Claude (Pro)", source: "claude-cli", credentialPath: "~/.claude/.credentials.json", registered: command.provider === "anthropic", authKind: "oauth" },
              { provider: "openai", label: "Codex (ChatGPT)", source: "codex-auth", credentialPath: "~/.codex/auth.json", registered: command.provider === "openai", authKind: "oauth" },
              { provider: "google", label: "gcloud ADC", source: "gcloud", credentialPath: "~/.config/gcloud", registered: true, authKind: "oauth" },
            ],
          }, 200);
          break;
        }
        case "memory.refresh": {
          // Preview harness: synthesize a JARVIS.md snapshot. Real reads are native-host owned.
          emit({
            type: "memory.snapshot",
            projectId: command.projectId,
            loading: false,
            present: true,
            projectName: "jarvis-code-gui-astryx",
            updatedAt: Date.now(),
            path: "~/jarvis_workspace/jarvis-code-gui-astryx/JARVIS.md",
            warnings: [],
            sections: previewMemorySections(),
          }, 300);
          break;
        }
        case "memory.updateSection": {
          previewMemoryBodies[command.field] = command.value;
          emit({
            type: "memory.snapshot",
            projectId: command.projectId,
            loading: false,
            present: true,
            projectName: "jarvis-code-gui-astryx",
            updatedAt: Date.now(),
            path: "~/jarvis_workspace/jarvis-code-gui-astryx/JARVIS.md",
            warnings: [],
            sections: previewMemorySections(),
          }, 150);
          break;
        }
        case "memory.recall": {
          const q = command.query.trim();
          emit({
            type: "memory.recall.result",
            projectId: command.projectId,
            result: q
              ? {
                  query: q,
                  text: `Recall for "${q}" (BM25 → bge-m3 reranked, preview):\n- turn 8,842: decided to keep model/effort in the composer toolbar (single source).\n- turn 8,610: retry auto-fallback wired to runtime.retry.setAuto.`,
                  fragments: [
                    { text: "composer toolbar is now the single source for model/effort", source: "raw", turnId: "8842" },
                    { text: "auto-retry toggle → runtime.retry.setAuto", source: "raw", turnId: "8610" },
                  ],
                  confidence: "HIGH",
                }
              : { query: q, text: "", fragments: [], confidence: "NONE" },
          }, 400);
          break;
        }
        case "ide.tree.refresh": {
          emit({ type: "ide.tree", projectId: command.projectId, loading: false, roots: PREVIEW_IDE_TREE }, 260);
          break;
        }
        case "ide.open": {
          const doc = PREVIEW_IDE_DOCS[command.nodeId];
          if (doc) emit({ type: "ide.document", projectId: command.projectId, ...doc }, 180);
          break;
        }
        case "ide.save": {
          const existing = Object.values(PREVIEW_IDE_DOCS).find((d) => d.id === command.documentId);
          if (existing) { existing.text = command.text; emit({ type: "ide.document", projectId: command.projectId, ...existing }, 120); }
          break;
        }
        case "ide.run": {
          emit({ type: "ide.runResult", projectId: command.projectId, threadId: command.threadId, nodeId: command.nodeId, output: "$ python3 main.py\nhello from Jarvis IDE (preview)\n", exitCode: 0, cancelled: false, truncated: false }, 500);
          break;
        }
        case "browser.open": {
          // Preview harness: the native host owns the real sandboxed WKWebView.
          // Here we synthesize a page-state stream so the chrome can be exercised.
          const tabId = `bp-${previewBrowserSeq++}`;
          previewBrowserTabs[tabId] = command.url;
          emit({ type: "browser.page", tabId, url: command.url, title: "Loading…", loading: true, canGoBack: false, canGoForward: false }, 60);
          emit({ type: "browser.page", tabId, url: command.url, title: previewTitleFor(command.url), loading: false, canGoBack: false, canGoForward: false }, 420);
          break;
        }
        case "browser.navigate": {
          previewBrowserTabs[command.tabId] = command.url;
          emit({ type: "browser.page", tabId: command.tabId, url: command.url, title: "Loading…", loading: true, canGoBack: true, canGoForward: false }, 60);
          emit({ type: "browser.page", tabId: command.tabId, url: command.url, title: previewTitleFor(command.url), loading: false, canGoBack: true, canGoForward: false }, 380);
          break;
        }
        case "browser.back":
        case "browser.forward":
        case "browser.reload": {
          const url = previewBrowserTabs[command.tabId] ?? "about:blank";
          emit({ type: "browser.page", tabId: command.tabId, url, title: previewTitleFor(url), loading: false, canGoBack: command.type !== "browser.back", canGoForward: command.type === "browser.back" }, 200);
          break;
        }
        case "browser.close": {
          delete previewBrowserTabs[command.tabId];
          break;
        }
        case "attachments.pick": {
          // Preview harness: synthesize a picked file. Real picking is native-owned (NSOpenPanel).
          const id = `att-${previewAttachments.length + 1}`;
          previewAttachments.push({ id, name: id === "att-1" ? "Financial Response.pdf" : `file-${id}.txt`, kind: id === "att-1" ? "pdf" : "text", mimeType: id === "att-1" ? "application/pdf" : "text/plain", byteSize: 128000, path: `~/Documents/${id}` });
          emit({ type: "attachments.snapshot", picking: false, attachments: [...previewAttachments] }, 300);
          break;
        }
        case "attachments.remove": {
          const idx = previewAttachments.findIndex((a) => a.id === command.attachmentId);
          if (idx >= 0) previewAttachments.splice(idx, 1);
          emit({ type: "attachments.snapshot", picking: false, attachments: [...previewAttachments] }, 80);
          break;
        }
        case "attachments.clear": {
          previewAttachments.length = 0;
          emit({ type: "attachments.snapshot", picking: false, attachments: [] }, 60);
          break;
        }
        case "runtime.roleModels.refresh":
        case "runtime.roleModels.setModel": {
          if (command.type === "runtime.roleModels.setModel") {
            previewRoleModels[command.role] = { provider: command.provider, id: command.modelId };
          }
          emit({ type: "runtime.roleModels.snapshot", projectPath: command.projectId, threadId: command.threadId, ...previewRoleModelsSnapshot() }, 300);
          break;
        }
        case "runtime.start": {
          runtimeBusy = false;
          steering = [];
          followUps = [];
          const runtimeScope = { projectPath: command.projectPath, threadId: command.threadId };
          emit({ type: "runtime.status", ...runtimeScope, status: "starting", detail: "Restoring Jarvis session" }, 20);
          emit({ type: "runtime.event", ...runtimeScope, event: {
            type: "response",
            command: "get_messages",
            success: true,
            data: { messages: [] },
          } }, 220);
          emit({ type: "runtime.status", ...runtimeScope, status: "ready" }, 320);
          break;
        }
        case "runtime.stop":
          runtimeBusy = false;
          steering = [];
          followUps = [];
          emit({ type: "runtime.event", ...scope(), event: { type: "queue_update", steering: [], followUp: [] } }, 20);
          emit({ type: "runtime.status", ...scope(), status: "stopped" }, 50);
          break;
        case "runtime.abort":
          runtimeBusy = false;
          steering = [];
          followUps = [];
          emit({ type: "runtime.event", ...scope(), event: { type: "queue_update", steering: [], followUp: [] } }, 50);
          emit({ type: "runtime.event", ...scope(), event: { type: "agent_end", messages: [] } }, 100);
          break;
        case "runtime.prompt": {
          if (runtimeBusy) {
            if (command.delivery === "steer") {
              steering = [...steering, command.text];
            } else {
              followUps = [...followUps, command.text];
            }
            emit({
              type: "runtime.event",
              ...scope(),
              event: { type: "queue_update", steering, followUp: followUps },
            }, 20);
            break;
          }
          runtimeBusy = true;
          emit({ type: "runtime.status", ...scope(), status: "busy" }, 20);
          emit({ type: "runtime.event", ...scope(), event: { type: "agent_start" } }, 80);
          emit({
            type: "runtime.event",
            ...scope(),
            event: {
              type: "message_update",
              assistantMessageEvent: { type: "text_delta", delta: "I’ll inspect the relevant project files and trace the request through the runtime." },
            },
          }, 360);
          emit({
            type: "runtime.event",
            ...scope(),
            event: { type: "tool_execution_start", toolCallId: "preview-read", toolName: "read", args: { path: "src" } },
          }, 700);
          emit({
            type: "runtime.event",
            ...scope(),
            event: {
              type: "tool_execution_end",
              toolCallId: "preview-read",
              toolName: "read",
              result: { content: "Project structure inspected" },
              isError: false,
            },
          }, 1100);
          window.setTimeout(() => {
            if (stopped) return;
            runtimeBusy = false;
            steering = [];
            followUps = [];
            bridge.receive({
              type: "runtime.event",
              ...scope(),
              event: { type: "queue_update", steering: [], followUp: [] },
            });
            bridge.receive({ type: "runtime.event", ...scope(), event: { type: "agent_end", messages: [] } });
          }, 1350);
          break;
        }
        case "runtime.respondToExtension":
          break;
        case "inspector.openExternal":
          window.open(command.url, "_blank", "noopener,noreferrer");
          break;
      }
    },
  };

  const bridge = new NativeBridge(transport);
  const originalDispose = bridge.dispose.bind(bridge);
  bridge.dispose = () => {
    stopped = true;
    originalDispose();
  };
  emit({ type: "host.ready", contractVersion: HOST_CONTRACT_VERSION, platform: "macos" });
  emitWorkspace(10);

  // Development-only scenario auto-play for the UI-5 screenshot harness.
  // `?scenario=<name>` deterministically drives the renderer into a target
  // visual state without a real runtime. Not a product surface; ignored unless
  // the query param is present.
  const scenario = new URLSearchParams(window.location.search).get("scenario");
  if (scenario) playScenario(scenario);

  function playScenario(name: string) {
    // Every scenario except "no-project" starts from a chosen project + thread + ready runtime.
    if (name === "no-project") return;

    projects = [previewProject];
    threads = [initialThread];
    selectedProjectId = previewProject.id;
    selectedThreadId = initialThread.id;
    const s = { projectPath: previewProject.path, threadId: initialThread.id };
    emitWorkspace(60);
    emit({ type: "runtime.settings", ...s, currentModel: {
      provider: previewModel.provider, id: previewModel.id, name: previewModel.name, reasoning: previewModel.reasoning,
    }, thinkingLevel: "medium", autoCompactionEnabled: true, availableModels: [previewModel] }, 90);
    emit({ type: "orchestration.snapshot", projectId: previewProject.id, threadId: initialThread.id, generatedAt: Date.now(), worktrees: [previewWorktree] }, 90);

    if (name === "stopped") return; // project+thread selected, runtime stopped

    if (name === "starting") {
      emit({ type: "runtime.status", ...s, status: "starting", detail: "Restoring Jarvis session" }, 120);
      return;
    }

    // ready baseline for the remaining scenarios
    emit({ type: "runtime.status", ...s, status: "ready" }, 140);
    // populated session stats so the inspector shows real numbers, not em-dashes
    // (sent late so the workspace selection is already applied to renderer state)
    emit({ type: "runtime.stats", ...s,
      sessionId: "preview-session",
      userMessages: 3,
      assistantMessages: 4,
      toolCalls: 12,
      toolResults: 12,
      totalMessages: 7,
      tokens: { input: 41200, output: 7010, cacheRead: 18400, cacheWrite: 2200, total: 48210 },
      cost: 0.31,
      contextUsage: { tokens: 48210, contextWindow: 200000, percent: 24 },
    }, 500);

    if (name === "ready") return;

    if (name === "streaming") {
      emit({ type: "runtime.status", ...s, status: "busy" }, 200);
      emit({ type: "runtime.event", ...s, event: { type: "agent_start" } }, 240);
      emit({ type: "runtime.event", ...s, event: { type: "message_update", assistantMessageEvent: { type: "text_delta", delta: "Tracing the request through RuntimeSupervisor and the JSONL transport." } } }, 320);
      emit({ type: "runtime.event", ...s, event: { type: "tool_execution_start", toolCallId: "cap-read", toolName: "read", args: { path: "macos/Sources/JarvisCodeApp/RuntimeSupervisor.swift" } } }, 420);
      // leave it running (no agent_end) so the streaming + running-tool state persists for capture
      return;
    }

    if (name === "approval") {
      emit({ type: "runtime.status", ...s, status: "busy" }, 200);
      emit({ type: "runtime.event", ...s, event: { type: "agent_start" } }, 240);
      emit({ type: "runtime.event", ...s, event: {
        type: "extension_ui_request",
        id: "cap-approval-1",
        method: "confirm",
        title: "Approval required",
        message: "Jarvis wants to run a shell command in the project directory: swift test --filter RuntimeDiscoveryTests",
      } }, 340);
      return;
    }

    if (name === "error") {
      emit({ type: "runtime.status", ...s, status: "busy" }, 200);
      emit({ type: "runtime.event", ...s, event: { type: "agent_start" } }, 240);
      emit({ type: "runtime.event", ...s, event: {
        type: "response",
        command: "bash",
        success: false,
        error: "Command failed: swift build exited with status 1 (see diagnostics).",
      } }, 340);
      emit({ type: "runtime.event", ...s, event: { type: "agent_end", messages: [] } }, 420);
      return;
    }

    if (name === "recovery") {
      // interrupted runtime → failed status (expected:false) surfaces the recover affordance
      emit({ type: "runtime.status", ...s, status: "busy" }, 200);
      emit({ type: "runtime.event", ...s, event: { type: "agent_start" } }, 240);
      emit({ type: "runtime.event", ...s, event: { type: "message_update", assistantMessageEvent: { type: "text_delta", delta: "Working on the refactor…" } } }, 320);
      emit({ type: "runtime.status", ...s, status: "failed", detail: "Runtime process exited unexpectedly", expected: false }, 480);
      return;
    }
  }

  return bridge;
}
