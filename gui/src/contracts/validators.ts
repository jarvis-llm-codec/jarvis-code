import {
  HOST_CONTRACT_VERSION,
  type ApprovalPolicy,
  type ArtifactPreview,
  type ArtifactSummary,
  type ExtensionResponse,
  type HostCommand,
  type HostEvent,
  type ProjectSummary,
  type ReviewDiffHunk,
  type ReviewDiffLine,
  type ReviewFile,
  type RuntimeModel,
  type RuntimeRetrySnapshot,
  type RuntimeSettingsSnapshot,
  type RuntimeStatsSnapshot,
  type RuntimeLastAssistantTextSnapshot,
  type ForkMessage,
  type RuntimeCommand,
  type RecoveryReason,
  type RuntimeStatus,
  type QueueMode,
  type ThinkingLevel,
  type ThreadRecoverySummary,
  type ThreadStatus,
  type ThreadSummary,
  type WorktreeSummary,
} from "./host-contract";
import { isJarvisRpcEvent } from "./jarvis-rpc";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || isNonEmptyString(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || isNonEmptyString(value);
}

function isRuntimeStatus(value: unknown): value is RuntimeStatus {
  return ["stopped", "starting", "ready", "busy", "stopping", "failed"].includes(String(value));
}

function isRuntimeRetrySnapshot(value: Record<string, unknown>): value is Record<string, unknown> & RuntimeRetrySnapshot {
  return (value.autoEnabled === null || typeof value.autoEnabled === "boolean") &&
    (value.phase === "idle" || value.phase === "waiting" || value.phase === "failed") &&
    isNonNegativeInteger(value.attempt) &&
    isNonNegativeInteger(value.maxAttempts) &&
    isNonNegativeInteger(value.delayMs) &&
    isNullableString(value.errorMessage) &&
    isNullableString(value.finalError);
}

function isThreadStatus(value: unknown): value is ThreadStatus {
  return ["idle", "running", "failed"].includes(String(value));
}

function isRecoveryReason(value: unknown): value is RecoveryReason {
  return ["app-terminated", "runtime-exited", "runtime-failed"].includes(String(value));
}

function isThreadRecoverySummary(value: unknown): value is ThreadRecoverySummary {
  return isRecord(value) && value.state === "interrupted" &&
    ((isRecoveryReason(value.reason) && typeof value.updatedAt === "number" && Number.isFinite(value.updatedAt)) ||
      (typeof value.detail === "string" && value.detail.trim().length > 0));
}

function isApprovalPolicy(value: unknown): value is ApprovalPolicy {
  return value === "manual" || value === "auto" || value === "skip";
}

function isPromptDelivery(value: unknown): value is "followUp" | "steer" {
  return value === "followUp" || value === "steer";
}

function isQueueMode(value: unknown): value is QueueMode {
  return value === "all" || value === "one-at-a-time";
}

const thinkingLevels: ThinkingLevel[] = ["off", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"];

function isThinkingLevel(value: unknown): value is ThinkingLevel {
  return thinkingLevels.includes(value as ThinkingLevel);
}

function isBoundedString(value: unknown, maxLength = 200): value is string {
  return isNonEmptyString(value) && value.length <= maxLength;
}

function isOptionalBoundedString(value: unknown, maxLength = 200): value is string | undefined {
  return value === undefined || (typeof value === "string" && value.length <= maxLength);
}

function isRuntimeModel(value: unknown): value is RuntimeModel {
  if (!isRecord(value) || !isBoundedString(value.provider) || !isBoundedString(value.id) ||
      !isBoundedString(value.name) || typeof value.reasoning !== "boolean" ||
      !Array.isArray(value.supportedThinkingLevels) || value.supportedThinkingLevels.length > thinkingLevels.length ||
      !value.supportedThinkingLevels.every(isThinkingLevel)) {
    return false;
  }
  return new Set(value.supportedThinkingLevels).size === value.supportedThinkingLevels.length;
}

function isRuntimeSettingsSnapshot(value: Record<string, unknown>): value is Record<string, unknown> & RuntimeSettingsSnapshot {
  if (!isThinkingLevel(value.thinkingLevel) || !Array.isArray(value.availableModels) ||
      value.availableModels.length > 256 || !value.availableModels.every(isRuntimeModel) ||
      (value.autoCompactionEnabled !== undefined && typeof value.autoCompactionEnabled !== "boolean")) {
    return false;
  }
  if (value.currentModel !== undefined) {
    if (!isRecord(value.currentModel) || !isBoundedString(value.currentModel.provider) ||
        !isBoundedString(value.currentModel.id) || !isBoundedString(value.currentModel.name) ||
        typeof value.currentModel.reasoning !== "boolean") {
      return false;
    }
  }
  const keys = value.availableModels.map((model) => `${model.provider}\u0000${model.id}`);
  return new Set(keys).size === keys.length;
}

function isRuntimeStatsSnapshot(value: unknown): value is RuntimeStatsSnapshot {
  if (!isRecord(value) || !isNonEmptyString(value.sessionId)) return false;
  const counters = ["userMessages", "assistantMessages", "toolCalls", "toolResults", "totalMessages"];
  if (!counters.every((key) => isNonNegativeInteger(value[key]))) return false;
  if (!isRecord(value.tokens) || !["input", "output", "cacheRead", "cacheWrite", "total"].every((key) => isNonNegativeInteger((value.tokens as Record<string, unknown>)[key]))) return false;
  if (typeof value.cost !== "number" || !Number.isFinite(value.cost) || value.cost < 0) return false;
  if (value.contextUsage !== undefined) {
    if (!isRecord(value.contextUsage) || !isNonNegativeInteger(value.contextUsage.tokens) ||
      !isPositiveInteger(value.contextUsage.contextWindow) || typeof value.contextUsage.percent !== "number" ||
      !Number.isFinite(value.contextUsage.percent) || value.contextUsage.percent < 0 || value.contextUsage.percent > 1) return false;
  }
  return true;
}

function isRuntimeLastAssistantTextSnapshot(value: unknown): value is RuntimeLastAssistantTextSnapshot {
  return isRecord(value) && isBoundedString(value.text, 20_000) && typeof value.updatedAt === "number" &&
    Number.isFinite(value.updatedAt);
}

function isForkMessage(value: unknown): value is ForkMessage {
  return isRecord(value) && isBoundedString(value.entryId, 200) && isBoundedString(value.text, 20_000);
}

function isRuntimeCommand(value: unknown): value is RuntimeCommand {
  return isRecord(value) && isBoundedString(value.name, 128) && isBoundedString(value.description, 500) &&
    (value.source === "extension" || value.source === "prompt" || value.source === "skill") &&
    (value.sourceInfo === null || isBoundedString(value.sourceInfo, 500));
}

function isProjectSummary(value: unknown): value is ProjectSummary {
  return isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.path) &&
    isNonEmptyString(value.name) &&
    typeof value.available === "boolean" &&
    typeof value.lastOpenedAt === "number" &&
    Number.isFinite(value.lastOpenedAt);
}

function isThreadSummary(value: unknown): value is ThreadSummary {
  return isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.projectId) &&
    isNonEmptyString(value.title) &&
    isOptionalString(value.sessionId) &&
    isOptionalString(value.sessionPath) &&
    isApprovalPolicy(value.approvalPolicy) &&
    isThreadStatus(value.status) &&
    (value.recovery === undefined || isThreadRecoverySummary(value.recovery)) &&
    typeof value.createdAt === "number" && Number.isFinite(value.createdAt) &&
    typeof value.updatedAt === "number" && Number.isFinite(value.updatedAt);
}

function isExtensionResponse(value: unknown): value is ExtensionResponse {
  if (!isRecord(value) || typeof value.kind !== "string") return false;
  if (value.kind === "confirm") return typeof value.confirmed === "boolean";
  if (value.kind === "select" || value.kind === "input") return value.value === null || typeof value.value === "string";
  return false;
}

function isLineNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function isReviewDiffLine(value: unknown): value is ReviewDiffLine {
  if (!isRecord(value) || typeof value.content !== "string") return false;
  if (value.kind === "context") return isLineNumber(value.oldLine) && isLineNumber(value.newLine);
  if (value.kind === "addition") return value.oldLine === null && isLineNumber(value.newLine);
  if (value.kind === "deletion") return isLineNumber(value.oldLine) && value.newLine === null;
  return false;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function isReviewDiffHunk(value: unknown): value is ReviewDiffHunk {
  return isRecord(value) &&
    isNonEmptyString(value.header) &&
    isNonNegativeInteger(value.oldStart) &&
    isNonNegativeInteger(value.oldLines) &&
    isNonNegativeInteger(value.newStart) &&
    isNonNegativeInteger(value.newLines) &&
    Array.isArray(value.lines) && value.lines.every(isReviewDiffLine);
}

function isReviewFile(value: unknown): value is ReviewFile {
  return isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.path) &&
    ["modified", "added", "deleted", "untracked", "conflicted"].includes(String(value.status)) &&
    isNonNegativeInteger(value.additions) &&
    isNonNegativeInteger(value.deletions) &&
    typeof value.binary === "boolean" &&
    typeof value.truncated === "boolean" &&
    Array.isArray(value.hunks) && value.hunks.every(isReviewDiffHunk);
}

function isArtifactKind(value: unknown): value is ArtifactSummary["kind"] {
  return ["text", "image", "pdf", "unsupported"].includes(String(value));
}

function isArtifactSummary(value: unknown): value is ArtifactSummary {
  return isRecord(value) &&
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.path) &&
    isArtifactKind(value.kind) &&
    isNonEmptyString(value.mimeType) &&
    isNonNegativeInteger(value.byteSize);
}

function isArtifactPreview(value: unknown): value is ArtifactPreview {
  if (!isRecord(value) || !isNonEmptyString(value.artifactId) || !isArtifactKind(value.kind) ||
      !isNonEmptyString(value.mimeType) || !isNonNegativeInteger(value.byteSize) || typeof value.truncated !== "boolean") {
    return false;
  }
  if (value.kind === "text") return typeof value.text === "string" && value.dataUrl === undefined;
  if (value.kind === "image") {
    if (value.text !== undefined) return false;
    if (value.dataUrl === undefined) return value.truncated;
    return typeof value.dataUrl === "string" &&
      /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/]*={0,2}$/.test(value.dataUrl);
  }
  return value.text === undefined && value.dataUrl === undefined;
}

function isNullableBoundedString(value: unknown, maxLength = 200): value is string | null {
  return value === null || isBoundedString(value, maxLength);
}

function isWorktreeSummary(value: unknown): value is WorktreeSummary {
  if (!isRecord(value) ||
      !isBoundedString(value.id) ||
      !isBoundedString(value.path, 1_024) ||
      !isBoundedString(value.displayName) ||
      typeof value.head !== "string" || !/^[0-9a-f]{40}$/i.test(value.head) ||
      !isNullableBoundedString(value.branch) ||
      typeof value.isDetached !== "boolean" ||
      typeof value.isBare !== "boolean" ||
      typeof value.isCurrentProject !== "boolean" ||
      (value.runtimeOwnership !== "selected" && value.runtimeOwnership !== "none") ||
      !isNullableBoundedString(value.runtimeThreadId) ||
      !isNullableBoundedString(value.lockedReason) ||
      !isNullableBoundedString(value.prunableReason)) {
    return false;
  }
  return value.runtimeOwnership === "selected"
    ? typeof value.runtimeThreadId === "string"
    : value.runtimeThreadId === null;
}

export function parseHostCommand(value: unknown): HostCommand | null {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.id) || value.contractVersion !== HOST_CONTRACT_VERSION || typeof value.type !== "string") {
    return null;
  }

  const base = { id: value.id, contractVersion: HOST_CONTRACT_VERSION } as const;
  switch (value.type) {
    case "runtime.start":
      return isNonEmptyString(value.projectPath) && isNonEmptyString(value.threadId)
        ? { ...base, type: value.type, projectPath: value.projectPath, threadId: value.threadId }
        : null;
    case "runtime.stop":
    case "runtime.abort":
    case "project.choose":
      return { ...base, type: value.type };
    case "runtime.retry.abort":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId)
        ? { ...base, type: value.type, projectId: value.projectId, threadId: value.threadId }
        : null;
    case "runtime.retry.setAuto":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId) && typeof value.enabled === "boolean"
        ? { ...base, type: value.type, projectId: value.projectId, threadId: value.threadId, enabled: value.enabled }
        : null;
    case "runtime.compact":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId) &&
        isOptionalBoundedString(value.customInstructions, 20_000)
        ? {
            ...base,
            type: value.type,
            projectId: value.projectId,
            threadId: value.threadId,
            ...(value.customInstructions === undefined ? {} : { customInstructions: value.customInstructions }),
          }
        : null;
    case "runtime.bash":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId) && isBoundedString(value.command, 20_000)
        ? { ...base, type: value.type, projectId: value.projectId, threadId: value.threadId, command: value.command }
        : null;
    case "runtime.bash.abort":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId)
        ? { ...base, type: value.type, projectId: value.projectId, threadId: value.threadId }
        : null;
    case "runtime.compaction.setAuto":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId) && typeof value.enabled === "boolean"
        ? { ...base, type: value.type, projectId: value.projectId, threadId: value.threadId, enabled: value.enabled }
        : null;
    case "runtime.queue.setSteeringMode":
    case "runtime.queue.setFollowUpMode":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId) && isQueueMode(value.mode)
        ? { ...base, type: value.type, projectId: value.projectId, threadId: value.threadId, mode: value.mode }
        : null;
    case "project.select":
    case "project.rename":
    case "project.remove":
    case "project.reveal":
      return isNonEmptyString(value.projectId) ? { ...base, type: value.type, projectId: value.projectId } : null;
    case "thread.create":
      return isNonEmptyString(value.projectId) ? { ...base, type: value.type, projectId: value.projectId } : null;
    case "thread.select":
      return isNonEmptyString(value.threadId) ? { ...base, type: value.type, threadId: value.threadId } : null;
    case "thread.setApprovalPolicy":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId) && isApprovalPolicy(value.policy)
        ? { ...base, type: value.type, projectId: value.projectId, threadId: value.threadId, policy: value.policy }
        : null;
    case "review.refresh":
    case "artifact.refresh":
      return isNonEmptyString(value.projectId) ? { ...base, type: value.type, projectId: value.projectId } : null;
    case "review.revert":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.path)
        ? { ...base, type: value.type, projectId: value.projectId, path: value.path }
        : null;
    case "artifact.load":
    case "artifact.reveal":
    case "artifact.open":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.artifactId)
        ? { ...base, type: value.type, projectId: value.projectId, artifactId: value.artifactId }
        : null;
    case "runtime.prompt":
      return isNonEmptyString(value.text) && (value.delivery === undefined || isPromptDelivery(value.delivery))
        ? { ...base, type: value.type, text: value.text, ...(value.delivery ? { delivery: value.delivery } : {}) }
        : null;
    case "runtime.respondToExtension":
      return isNonEmptyString(value.requestId) && isExtensionResponse(value.response)
        ? { ...base, type: value.type, requestId: value.requestId, response: value.response }
        : null;
    case "runtime.settings.refresh":
    case "runtime.stats.refresh":
    case "runtime.lastAssistantText.refresh":
    case "runtime.forkMessages":
    case "runtime.commands.refresh":
    case "runtime.newSession":
    case "runtime.clone":
    case "orchestration.refresh":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId)
        ? { ...base, type: value.type, projectId: value.projectId, threadId: value.threadId }
        : null;
    case "runtime.fork":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId) &&
        isBoundedString(value.entryId, 200) && value.entryId.length > 0
        ? { ...base, type: value.type, projectId: value.projectId, threadId: value.threadId, entryId: value.entryId }
        : null;
    case "runtime.exportHtml":
      return value.path === undefined && isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId)
        ? { ...base, type: value.type, projectId: value.projectId, threadId: value.threadId }
        : null;
    case "runtime.settings.setModel":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId) &&
        isBoundedString(value.provider) && isBoundedString(value.modelId)
        ? {
            ...base,
            type: value.type,
            projectId: value.projectId,
            threadId: value.threadId,
            provider: value.provider,
            modelId: value.modelId,
          }
        : null;
    case "runtime.settings.cycleModel":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId)
        ? { ...base, type: value.type, projectId: value.projectId, threadId: value.threadId }
        : null;
    case "runtime.settings.cycleThinkingLevel":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId)
        ? { ...base, type: value.type, projectId: value.projectId, threadId: value.threadId }
        : null;
    case "runtime.settings.setThinkingLevel":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId) && isThinkingLevel(value.level)
        ? { ...base, type: value.type, projectId: value.projectId, threadId: value.threadId, level: value.level }
        : null;
    case "runtime.exportLog":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId)
        ? { ...base, type: value.type, projectId: value.projectId, threadId: value.threadId }
        : null;
    case "inspector.openExternal":
      return isNonEmptyString(value.url) ? { ...base, type: value.type, url: value.url } : null;
    default:
      return null;
  }
}

export function parseHostEvent(value: unknown): HostEvent | null {
  if (!isRecord(value) || typeof value.type !== "string") return null;

  switch (value.type) {
    case "host.ready":
      return value.contractVersion === HOST_CONTRACT_VERSION && (value.platform === "macos" || value.platform === "windows")
        ? (value as HostEvent)
        : null;
    case "host.ack":
      return isNonEmptyString(value.commandId) ? (value as HostEvent) : null;
    case "workspace.snapshot":
      return Array.isArray(value.projects) && value.projects.every(isProjectSummary) &&
        Array.isArray(value.threads) && value.threads.every(isThreadSummary) &&
        isNullableString(value.selectedProjectId) && isNullableString(value.selectedThreadId)
        ? (value as HostEvent)
        : null;
    case "review.snapshot":
      return isNonEmptyString(value.projectId) &&
        typeof value.generatedAt === "number" && Number.isFinite(value.generatedAt) &&
        Array.isArray(value.files) && value.files.every(isReviewFile)
        ? (value as HostEvent)
        : null;
    case "artifact.snapshot":
      return isNonEmptyString(value.projectId) &&
        typeof value.generatedAt === "number" && Number.isFinite(value.generatedAt) &&
        Array.isArray(value.artifacts) && value.artifacts.every(isArtifactSummary)
        ? (value as HostEvent)
        : null;
    case "artifact.preview":
      return isNonEmptyString(value.projectId) && isArtifactPreview(value) ? (value as unknown as HostEvent) : null;
    case "artifact.provenance":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId) &&
        isNonEmptyString(value.runtimeId) && isNonEmptyString(value.artifactId) &&
        isBoundedString(value.source, 160) && isBoundedString(value.label, 160) &&
        isBoundedString(value.eventType, 160) && typeof value.createdAt === "number" && Number.isFinite(value.createdAt) &&
        isBoundedString(value.revision, 200) && !value.artifactId.includes("/") && !value.artifactId.includes("\\")
        ? (value as HostEvent) : null;
    case "orchestration.snapshot":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId) &&
        typeof value.generatedAt === "number" && Number.isFinite(value.generatedAt) &&
        Array.isArray(value.worktrees) && value.worktrees.length <= 128 && value.worktrees.every(isWorktreeSummary)
        ? (value as HostEvent)
        : null;
    case "runtime.status":
      return isNonEmptyString(value.projectPath) && isNonEmptyString(value.threadId) && isRuntimeStatus(value.status)
        ? (value as HostEvent)
        : null;
    case "runtime.retry":
      return isNonEmptyString(value.projectPath) && isNonEmptyString(value.threadId) && isRuntimeRetrySnapshot(value)
        ? (value as unknown as HostEvent)
        : null;
    case "runtime.settings":
      return isNonEmptyString(value.projectPath) && isNonEmptyString(value.threadId) && isRuntimeSettingsSnapshot(value)
        ? (value as unknown as HostEvent)
        : null;
    case "runtime.stats":
      return isNonEmptyString(value.projectPath) && isNonEmptyString(value.threadId) && isRuntimeStatsSnapshot(value)
        ? (value as unknown as HostEvent)
        : null;
    case "runtime.lastAssistantText":
      return isNonEmptyString(value.projectPath) && isNonEmptyString(value.threadId) && isRuntimeLastAssistantTextSnapshot(value)
        ? (value as unknown as HostEvent)
        : null;
    case "runtime.forkMessages":
      return isNonEmptyString(value.projectPath) && isNonEmptyString(value.threadId) &&
        Array.isArray(value.messages) && value.messages.length <= 512 && value.messages.every(isForkMessage)
        ? (value as unknown as HostEvent)
        : null;
    case "runtime.commands":
      return isNonEmptyString(value.projectPath) && isNonEmptyString(value.threadId) &&
        Array.isArray(value.commands) && value.commands.length <= 128 && value.commands.every(isRuntimeCommand)
        ? (value as unknown as HostEvent)
        : null;
    case "runtime.event":
      return isNonEmptyString(value.projectPath) && isNonEmptyString(value.threadId) && isJarvisRpcEvent(value.event)
        ? (value as HostEvent)
        : null;
    case "runtime.stderr":
      return isNonEmptyString(value.projectPath) && isNonEmptyString(value.threadId) && typeof value.line === "string"
        ? (value as HostEvent)
        : null;
    case "runtime.exit":
      return isNonEmptyString(value.projectPath) && isNonEmptyString(value.threadId) &&
        (value.code === null || typeof value.code === "number") && typeof value.expected === "boolean"
        ? (value as HostEvent)
        : null;
    case "host.error": {
      const hasNoScope = value.projectPath === undefined && value.threadId === undefined;
      const hasValidScope = isNonEmptyString(value.projectPath) && isNonEmptyString(value.threadId);
      return isNonEmptyString(value.code) && typeof value.message === "string" &&
        typeof value.recoverable === "boolean" &&
        (value.commandId === undefined || isNonEmptyString(value.commandId)) &&
        (hasNoScope || hasValidScope)
        ? (value as HostEvent)
        : null;
    }
    case "accounts.snapshot":
      return typeof value.scanning === "boolean" && Array.isArray(value.accounts)
        ? (value as HostEvent)
        : null;
    case "memory.snapshot":
      return isNonEmptyString(value.projectId) &&
        typeof value.loading === "boolean" && typeof value.present === "boolean" &&
        Array.isArray(value.sections) && value.sections.length <= 32
        ? (value as unknown as HostEvent)
        : null;
    case "memory.recall.result":
      return isNonEmptyString(value.projectId) && isRecord(value.result) &&
        typeof (value.result as { query?: unknown }).query === "string"
        ? (value as HostEvent)
        : null;
    case "runtime.roleModels.snapshot":
      return isNonEmptyString(value.projectPath) && isNonEmptyString(value.threadId) &&
        Array.isArray(value.slots) && value.slots.length <= 8 &&
        Array.isArray(value.availableModels)
        ? (value as unknown as HostEvent)
        : null;
    case "attachments.snapshot":
      return typeof value.picking === "boolean" && Array.isArray(value.attachments) && value.attachments.length <= 64
        ? (value as unknown as HostEvent)
        : null;
    case "ide.tree":
      return isNonEmptyString(value.projectId) && typeof value.loading === "boolean" && Array.isArray(value.roots)
        ? (value as unknown as HostEvent)
        : null;
    case "ide.document":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.id) &&
        typeof value.text === "string" && typeof value.readonly === "boolean"
        ? (value as unknown as HostEvent)
        : null;
    case "ide.runResult":
      return isNonEmptyString(value.projectId) && isNonEmptyString(value.threadId) &&
        isNonEmptyString(value.nodeId) && typeof value.output === "string"
        ? (value as unknown as HostEvent)
        : null;
    case "browser.page":
      return isNonEmptyString(value.tabId) && typeof value.url === "string" &&
        typeof value.loading === "boolean" && typeof value.canGoBack === "boolean" &&
        typeof value.canGoForward === "boolean"
        ? (value as unknown as HostEvent)
        : null;
    default:
      return null;
  }
}
