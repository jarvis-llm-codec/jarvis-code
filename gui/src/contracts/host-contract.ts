import type { JarvisRpcEvent, JsonValue } from "./jarvis-rpc";

export const HOST_CONTRACT_VERSION = 14 as const;
export type HostPlatform = "macos" | "windows";
export type ApprovalPolicy = "manual" | "auto" | "skip";
export type PromptDelivery = "followUp" | "steer";
export type QueueMode = "all" | "one-at-a-time";
export type ThinkingLevel = "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max" | "ultra";
export type RuntimeStatus = "stopped" | "starting" | "ready" | "busy" | "stopping" | "failed";
export type RetryPhase = "idle" | "waiting" | "failed";
export interface RuntimeRetrySnapshot {
  autoEnabled: boolean | null;
  phase: RetryPhase;
  attempt: number;
  maxAttempts: number;
  delayMs: number;
  errorMessage: string | null;
  finalError: string | null;
}

export interface RuntimeModel {
  provider: string;
  id: string;
  name: string;
  reasoning: boolean;
  supportedThinkingLevels: ThinkingLevel[];
}

export interface CurrentRuntimeModel {
  provider: string;
  id: string;
  name: string;
  reasoning: boolean;
}

/**
 * JLC agent roles that each carry their own model harness. The runtime routes
 * different roles to different models (mirrors `jarvis-code`'s chat / subagent /
 * encoder split and OMO's per-role fallback chains):
 * - chat: the interactive turn model
 * - subagent: the model `delegate_subagent` runs on
 * - encoder: the memory encoder/router model (e.g. gpt-5.4-mini)
 */
export type AgentRole = "chat" | "subagent" | "encoder";

export const AGENT_ROLES: readonly AgentRole[] = ["chat", "subagent", "encoder"] as const;

/**
 * One rung of a role's fallback chain, as OMO models it: an ordered list of
 * providers tried in turn, the model, and an optional reasoning-effort variant.
 * Read-only in the GUI — the runtime owns chain composition.
 */
export interface RoleFallbackRung {
  providers: string[];
  model: string;
  variant?: string;
}

export interface RoleModelSlot {
  role: AgentRole;
  /** Currently-selected model for this role, if the runtime reports one. */
  currentModel?: CurrentRuntimeModel;
  /** Reasoning-effort variant for this role (e.g. "low" | "high" | "xhigh"). */
  variant?: string;
  /** The role's fallback chain, when the runtime exposes it (display-only). */
  fallbackChain?: RoleFallbackRung[];
}

export interface RoleModelsSnapshot {
  slots: RoleModelSlot[];
  /** Provider catalog available to assign to any role. */
  availableModels: RuntimeModel[];
  /** True while the runtime is applying a role model change. */
  applying?: boolean;
}

/**
 * A locally-authenticated AI provider account discovered by the native host by
 * scanning well-known CLI credential locations (e.g. ~/.claude, ~/.codex/auth.json,
 * gcloud config). The renderer never reads the filesystem — the native supervisor
 * performs the scan and reports these. Secrets are never sent to the renderer.
 */
export interface DetectedAccount {
  provider: string;
  /** Human label, e.g. "Claude (Pro)" or the account email when exposed by the CLI. */
  label: string;
  /** How the account was found, e.g. "claude-cli" | "codex-auth" | "gcloud". */
  source: string;
  /** Display-only path where the credential was found (never the secret itself). */
  credentialPath?: string;
  /** Whether this account is already registered/active in Jarvis. */
  registered: boolean;
  /** Auth kind if the scanner can tell. */
  authKind?: "oauth" | "api-key" | "unknown";
}

export interface AccountsSnapshot {
  scanning: boolean;
  accounts: DetectedAccount[];
  scannedAt?: number;
}

/**
 * JLC durable project memory. Mirrors the runtime's `JARVIS.md` section model
 * (sidecar `jarvis_sidecar/memory_files.py`): each canonical section answers a
 * different question, not a temporal slice. The GUI never owns memory — the
 * native host reads `<project>/JARVIS.md` and writes sections back through the
 * sidecar `POST /update_jarvis_md` endpoint. Renderer only inspects/edits.
 */
export type MemorySectionField =
  | "NOW"
  | "MAP"
  | "LAW"
  | "BAN"
  | "HABIT"
  | "WHY"
  | "OMM"
  | "RAW"
  | "DESIGN_BRIEF";

export const MEMORY_SECTION_FIELDS: readonly MemorySectionField[] = [
  "NOW",
  "MAP",
  "LAW",
  "BAN",
  "HABIT",
  "WHY",
  "OMM",
  "RAW",
] as const;

export interface MemorySection {
  field: MemorySectionField;
  /** Human header, e.g. "NOW — Current Active Task". */
  title: string;
  /** Raw markdown body of the section (verbatim from JARVIS.md). */
  body: string;
}

export interface MemorySnapshot {
  /** Whether the host is currently (re)reading JARVIS.md. */
  loading: boolean;
  /** True once the host has resolved a JARVIS.md for the project. */
  present: boolean;
  projectName?: string;
  /** ISO/epoch of the JARVIS.md frontmatter `updated:` line, when parsed. */
  updatedAt?: number;
  sections: MemorySection[];
  /** Absolute path shown read-only (never used by the renderer for I/O). */
  path?: string;
  /** Non-fatal read warnings, e.g. "project memory truncated". */
  warnings?: string[];
}

export interface MemoryRecallFragment {
  text: string;
  source?: string;
  turnId?: string;
}

export interface MemoryRecallResult {
  query: string;
  /** Compact recall text (BM25 → bge-m3 reranked) from the sidecar. */
  text: string;
  fragments: MemoryRecallFragment[];
  confidence: "HIGH" | "LOW" | "NONE";
}

/**
 * A file the user attached to the composer. The native host owns the file
 * dialog + filesystem; the renderer only ever sees an opaque `id` plus display
 * metadata (never a live path it can read). Prompts carry `attachmentIds`, and
 * the runtime resolves them back to bytes native-side. Mirrors ArtifactSummary's
 * opaque-id discipline.
 */
export type AttachmentKind = "image" | "pdf" | "text" | "code" | "file";

export interface Attachment {
  /** Opaque id minted by the native host; the renderer references only this. */
  id: string;
  /** Display file name. */
  name: string;
  kind: AttachmentKind;
  mimeType: string;
  byteSize: number;
  /** Display-only path (shown, never read by the renderer). */
  path?: string;
}

export interface AttachmentsSnapshot {
  /** True while the native file dialog is open / resolving. */
  picking: boolean;
  attachments: Attachment[];
}

/**
 * Embedded IDE (JetBrains-style: project tool-window tree + tabbed editors).
 * The native host owns the filesystem; the renderer references files by opaque
 * `id` only (never a path), reads bounded content, and saves through a native
 * atomic write. Execution is NOT done here — `ide.run` routes to the runtime's
 * bash path (BAN-001), never a renderer-composed shell string.
 */
export interface IdeFileNode {
  /** Opaque id minted by the native host; the renderer never sees a raw path. */
  id: string;
  name: string;
  kind: "file" | "dir";
  /** Directory children, when loaded (lazy). */
  children?: IdeFileNode[];
  /** Highlighter language hint for files, e.g. "python" | "json" | "markdown". */
  language?: string;
}

export interface IdeDocument {
  id: string;
  name: string;
  language: string;
  /** File text (bounded; large/binary files come back readonly). */
  text: string;
  truncated: boolean;
  readonly: boolean;
  byteSize: number;
}

export interface IdeTreeSnapshot {
  loading: boolean;
  roots: IdeFileNode[];
}

/**
 * State of one sandboxed browser tab. The page itself is rendered by the native
 * host's sandboxed WKWebView, referenced by opaque tabId — the renderer draws
 * only the chrome and never controls the web engine (BAN-002).
 */
export interface BrowserPage {
  /** Opaque tab id minted by the native host. */
  tabId: string;
  url: string;
  title: string;
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  faviconDataUrl?: string;
  /** Native-side error (blocked scheme, load failure) — surfaced, never faked. */
  error?: string;
}


export interface RuntimeSettingsSnapshot {
  currentModel?: CurrentRuntimeModel;
  thinkingLevel: ThinkingLevel;
  autoCompactionEnabled?: boolean;
  availableModels: RuntimeModel[];
}

export interface RuntimeBashResult {
  output: string;
  exitCode: number | null;
  cancelled: boolean;
  truncated: boolean;
}

export interface RuntimeContextUsage {
  tokens: number;
  contextWindow: number;
  percent: number;
}

export interface RuntimeStatsSnapshot {
  sessionId: string;
  userMessages: number;
  assistantMessages: number;
  toolCalls: number;
  toolResults: number;
  totalMessages: number;
  tokens: {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
    total: number;
  };
  cost: number;
  contextUsage?: RuntimeContextUsage;
}

export interface RuntimeLastAssistantTextSnapshot {
  text: string;
  updatedAt: number;
}

export interface ForkMessage {
  entryId: string;
  text: string;
}

export type RuntimeCommandSource = "extension" | "prompt" | "skill";
export interface RuntimeCommand {
  name: string;
  description: string;
  source: RuntimeCommandSource;
  sourceInfo: string | null;
}
export type ThreadStatus = "idle" | "running" | "failed";
export type RecoveryState = "interrupted";
export type RecoveryReason = "app-terminated" | "runtime-exited" | "runtime-failed";

export interface ThreadRecoverySummary {
  state: RecoveryState;
  reason?: RecoveryReason;
  detail?: string;
  updatedAt?: number;
}

export interface ProjectSummary {
  id: string;
  path: string;
  name: string;
  available: boolean;
  lastOpenedAt: number;
}

export interface ThreadSummary {
  id: string;
  projectId: string;
  title: string;
  sessionId?: string;
  sessionPath?: string;
  approvalPolicy: ApprovalPolicy;
  status: ThreadStatus;
  recovery?: ThreadRecoverySummary;
  createdAt: number;
  updatedAt: number;
}

export type ReviewFileStatus = "modified" | "added" | "deleted" | "untracked" | "conflicted";
export type ReviewDiffLineKind = "context" | "addition" | "deletion";

export interface ReviewDiffLine {
  kind: ReviewDiffLineKind;
  oldLine: number | null;
  newLine: number | null;
  content: string;
}

export interface ReviewDiffHunk {
  header: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: ReviewDiffLine[];
}

export interface ReviewFile {
  id: string;
  path: string;
  status: ReviewFileStatus;
  additions: number;
  deletions: number;
  binary: boolean;
  truncated: boolean;
  hunks: ReviewDiffHunk[];
}

export type ArtifactKind = "text" | "image" | "pdf" | "unsupported";

export interface ArtifactSummary {
  id: string;
  path: string;
  kind: ArtifactKind;
  mimeType: string;
  byteSize: number;
}

export interface ArtifactProvenance {
  type: "artifact.provenance";
  projectId: string;
  threadId: string;
  runtimeId: string;
  artifactId: string;
  source: string;
  label: string;
  eventType: string;
  createdAt: number;
  revision?: string;
}

export interface ArtifactPreview {
  artifactId: string;
  kind: ArtifactKind;
  mimeType: string;
  byteSize: number;
  truncated: boolean;
  text?: string;
  dataUrl?: string;
}

export type RuntimeOwnership = "selected" | "none";

export interface WorktreeSummary {
  id: string;
  path: string;
  displayName: string;
  head: string;
  branch: string | null;
  isDetached: boolean;
  isBare: boolean;
  isCurrentProject: boolean;
  runtimeOwnership: RuntimeOwnership;
  runtimeThreadId: string | null;
  lockedReason: string | null;
  prunableReason: string | null;
}

interface CommandBase {
  id: string;
  contractVersion: typeof HOST_CONTRACT_VERSION;
}

export type ExtensionResponse =
  | { kind: "confirm"; confirmed: boolean }
  | { kind: "select"; value: string | null }
  | { kind: "input"; value: string | null };

export type HostCommand =
  | (CommandBase & { type: "runtime.start"; projectPath: string; threadId: string })
  | (CommandBase & { type: "runtime.stop" })
  | (CommandBase & { type: "runtime.prompt"; text: string; delivery?: PromptDelivery; attachmentIds?: string[] })
  | (CommandBase & { type: "runtime.abort" })
  | (CommandBase & { type: "runtime.compact"; projectId: string; threadId: string; customInstructions?: string })
  | (CommandBase & { type: "runtime.bash"; projectId: string; threadId: string; command: string })
  | (CommandBase & { type: "runtime.bash.abort"; projectId: string; threadId: string })
  | (CommandBase & { type: "runtime.stats.refresh"; projectId: string; threadId: string })
  | (CommandBase & { type: "runtime.lastAssistantText.refresh"; projectId: string; threadId: string })
  | (CommandBase & { type: "runtime.forkMessages"; projectId: string; threadId: string })
  | (CommandBase & { type: "runtime.commands.refresh"; projectId: string; threadId: string })
  | (CommandBase & { type: "runtime.newSession"; projectId: string; threadId: string })
  | (CommandBase & { type: "runtime.clone"; projectId: string; threadId: string })
  | (CommandBase & { type: "runtime.fork"; projectId: string; threadId: string; entryId: string })
  | (CommandBase & { type: "runtime.exportHtml"; projectId: string; threadId: string })
  | (CommandBase & { type: "runtime.retry.setAuto"; projectId: string; threadId: string; enabled: boolean })
  | (CommandBase & { type: "runtime.retry.abort"; projectId: string; threadId: string })
  | (CommandBase & { type: "runtime.queue.setSteeringMode"; projectId: string; threadId: string; mode: QueueMode })
  | (CommandBase & { type: "runtime.queue.setFollowUpMode"; projectId: string; threadId: string; mode: QueueMode })
  | (CommandBase & { type: "runtime.compaction.setAuto"; projectId: string; threadId: string; enabled: boolean })
  | (CommandBase & { type: "runtime.respondToExtension"; requestId: string; response: ExtensionResponse })
  | (CommandBase & { type: "runtime.settings.refresh"; projectId: string; threadId: string })
  | (CommandBase & {
      type: "runtime.settings.setModel";
      projectId: string;
      threadId: string;
      provider: string;
      modelId: string;
    })
  | (CommandBase & { type: "runtime.settings.cycleModel"; projectId: string; threadId: string })
  | (CommandBase & { type: "runtime.settings.cycleThinkingLevel"; projectId: string; threadId: string })
  | (CommandBase & {
      type: "runtime.settings.setThinkingLevel";
      projectId: string;
      threadId: string;
      level: ThinkingLevel;
    })
  | (CommandBase & { type: "runtime.exportLog"; projectId: string; threadId: string })
  | (CommandBase & { type: "project.choose" })
  | (CommandBase & { type: "project.select"; projectId: string })
  | (CommandBase & { type: "project.rename"; projectId: string })
  | (CommandBase & { type: "project.remove"; projectId: string })
  | (CommandBase & { type: "project.reveal"; projectId: string })
  | (CommandBase & { type: "thread.create"; projectId: string })
  | (CommandBase & { type: "thread.select"; threadId: string })
  | (CommandBase & { type: "thread.setApprovalPolicy"; projectId: string; threadId: string; policy: ApprovalPolicy })
  | (CommandBase & { type: "review.refresh"; projectId: string })
  | (CommandBase & { type: "review.revert"; projectId: string; path: string })
  | (CommandBase & { type: "artifact.refresh"; projectId: string })
  | (CommandBase & { type: "artifact.load" | "artifact.reveal" | "artifact.open"; projectId: string; artifactId: string })
  | (CommandBase & { type: "orchestration.refresh"; projectId: string; threadId: string })
  | (CommandBase & { type: "accounts.detect" })
  | (CommandBase & { type: "accounts.register"; provider: string; source: string })
  | (CommandBase & { type: "memory.refresh"; projectId: string })
  | (CommandBase & { type: "memory.updateSection"; projectId: string; field: MemorySectionField; value: string })
  | (CommandBase & { type: "memory.recall"; projectId: string; query: string })
  | (CommandBase & { type: "ide.tree.refresh"; projectId: string })
  | (CommandBase & { type: "ide.open"; projectId: string; nodeId: string })
  | (CommandBase & { type: "ide.save"; projectId: string; documentId: string; text: string })
  | (CommandBase & { type: "ide.run"; projectId: string; threadId: string; nodeId: string })
  | (CommandBase & { type: "browser.open"; url: string })
  | (CommandBase & { type: "browser.navigate"; tabId: string; url: string })
  | (CommandBase & { type: "browser.back"; tabId: string })
  | (CommandBase & { type: "browser.forward"; tabId: string })
  | (CommandBase & { type: "browser.reload"; tabId: string })
  | (CommandBase & { type: "browser.close"; tabId: string })
  | (CommandBase & { type: "attachments.pick" })
  | (CommandBase & { type: "attachments.remove"; attachmentId: string })
  | (CommandBase & { type: "attachments.clear" })
  | (CommandBase & { type: "runtime.roleModels.refresh"; projectId: string; threadId: string })
  | (CommandBase & {
      type: "runtime.roleModels.setModel";
      projectId: string;
      threadId: string;
      role: AgentRole;
      provider: string;
      modelId: string;
    })
  | (CommandBase & { type: "inspector.openExternal"; url: string });

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, Extract<keyof T, K>> : never;
export type HostCommandInput = DistributiveOmit<HostCommand, "id">;

interface RuntimeEventScope {
  projectPath: string;
  threadId: string;
}

export type HostEvent =
  | { type: "host.ready"; contractVersion: typeof HOST_CONTRACT_VERSION; platform: HostPlatform }
  | { type: "host.ack"; commandId: string; data?: JsonValue }
  | {
      type: "workspace.snapshot";
      projects: ProjectSummary[];
      threads: ThreadSummary[];
      selectedProjectId: string | null;
      selectedThreadId: string | null;
    }
  | { type: "review.snapshot"; projectId: string; generatedAt: number; files: ReviewFile[] }
  | { type: "artifact.snapshot"; projectId: string; generatedAt: number; artifacts: ArtifactSummary[] }
  | ArtifactProvenance
  | ({ type: "artifact.preview"; projectId: string } & ArtifactPreview)
  | { type: "orchestration.snapshot"; projectId: string; threadId: string; generatedAt: number; worktrees: WorktreeSummary[] }
  | ({ type: "accounts.snapshot" } & AccountsSnapshot)
  | ({ type: "memory.snapshot"; projectId: string } & MemorySnapshot)
  | { type: "memory.recall.result"; projectId: string; result: MemoryRecallResult }
  | ({ type: "runtime.roleModels.snapshot" } & RuntimeEventScope & RoleModelsSnapshot)
  | ({ type: "attachments.snapshot" } & AttachmentsSnapshot)
  | ({ type: "ide.tree"; projectId: string } & IdeTreeSnapshot)
  | ({ type: "ide.document"; projectId: string } & IdeDocument)
  | ({ type: "ide.runResult"; projectId: string; threadId: string; nodeId: string } & RuntimeBashResult)
  | ({ type: "browser.page" } & BrowserPage)
  | ({ type: "runtime.status"; status: RuntimeStatus; detail?: string } & RuntimeEventScope)
  | ({ type: "runtime.retry" } & RuntimeEventScope & RuntimeRetrySnapshot)
  | ({ type: "runtime.settings" } & RuntimeEventScope & RuntimeSettingsSnapshot)
  | ({ type: "runtime.stats" } & RuntimeEventScope & RuntimeStatsSnapshot)
  | ({ type: "runtime.lastAssistantText" } & RuntimeEventScope & RuntimeLastAssistantTextSnapshot)
  | ({ type: "runtime.forkMessages"; messages: ForkMessage[] } & RuntimeEventScope)
  | ({ type: "runtime.commands"; commands: RuntimeCommand[] } & RuntimeEventScope)
  | ({ type: "runtime.event"; event: JarvisRpcEvent } & RuntimeEventScope)
  | ({ type: "runtime.stderr"; line: string } & RuntimeEventScope)
  | ({ type: "runtime.exit"; code: number | null; expected: boolean } & RuntimeEventScope)
  | {
      type: "host.error";
      commandId?: string;
      code: string;
      message: string;
      recoverable: boolean;
      projectPath?: string;
      threadId?: string;
    };

export interface HostTransport {
  postMessage(command: HostCommand): void;
}
