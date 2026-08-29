import type { HostEvent } from "../../contracts/host-contract";
import type { JarvisRpcEvent } from "../../contracts/jarvis-rpc";
import type { AssistantTimelineItem, TaskState, TimelineItem, ToolTimelineItem } from "./task-state";

export type TaskAction =
  | { type: "host-event"; event: HostEvent }
  | { type: "prompt-sent"; id: string; text: string }
  | { type: "extension-resolved"; requestId: string }
  | { type: "clear-timeline" };

export function createInitialTaskState(): TaskState {
  return {
    hostReady: false,
    projects: [],
    threads: [],
    project: null,
    thread: null,
    runtime: {
      status: "stopped",
      retry: {
        autoEnabled: null,
        phase: "idle",
        attempt: 0,
        maxAttempts: 0,
        delayMs: 0,
        errorMessage: null,
        finalError: null,
      },
    },
    stats: null,
    statsUpdatedAt: null,
    lastAssistantText: null,
    forkMessages: [],
    runtimeCommands: [],
    steering: [],
    followUps: [],
    timeline: [],
    diagnostics: [],
    activeAssistantId: null,
    sequence: 0,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function eventMatchesSelection(state: TaskState, projectPath: string, threadId: string): boolean {
  return state.project?.path === projectPath && state.thread?.id === threadId;
}

const maxRuntimeQueueItems = 50;
const maxRuntimeQueueItemLength = 20_000;

function parseRuntimeQueueItems(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > maxRuntimeQueueItems) return null;
  if (value.some((item) =>
    typeof item !== "string" || item.trim().length === 0 || item.length > maxRuntimeQueueItemLength
  )) return null;
  return [...value] as string[];
}

function parseNativeApprovalResolution(event: JarvisRpcEvent, method: string) {
  if (!Object.prototype.hasOwnProperty.call(event, "nativeResolution")) return { present: false } as const;
  if (!isRecord(event.nativeResolution)) return { present: true } as const;

  const policy = event.nativeResolution.policy;
  const decision = event.nativeResolution.decision;
  const valid =
    (policy === "auto" && decision === "approved" && method === "confirm") ||
    (policy === "skip" && decision === "declined" && method === "confirm") ||
    (policy === "skip" && decision === "cancelled" && ["select", "input", "editor"].includes(method));

  return valid
    ? { present: true, resolution: { policy, decision } } as const
    : { present: true } as const;
}

function replaceTimelineItem(state: TaskState, id: string, update: (item: TimelineItem) => TimelineItem): TimelineItem[] {
  return state.timeline.map((item) => (item.id === id ? update(item) : item));
}

function appendDiagnostic(
  state: TaskState,
  message: string,
  raw?: unknown,
  level: "info" | "warning" | "error" = "warning",
): TaskState {
  const sequence = state.sequence + 1;
  return {
    ...state,
    sequence,
    diagnostics: [...state.diagnostics, { id: `diagnostic-${sequence}`, level, message, raw }],
  };
}

function extractMessageText(message: unknown): string {
  if (!isRecord(message)) return "";
  const content = message.content;
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .filter(isRecord)
    .filter((part) => part.type === "text" && typeof part.text === "string")
    .map((part) => String(part.text))
    .join("");
}

function applyForkMessages(state: TaskState, messages: TaskState["forkMessages"]): TaskState {
  let forkIndex = 0;
  const timeline = state.timeline.map((item) => {
    if (item.kind !== "user") return item;
    const forkMessage = messages[forkIndex++];
    return { ...item, forkEntryId: forkMessage?.entryId };
  });
  return { ...state, forkMessages: messages, timeline };
}

function restoreMessageHistory(state: TaskState, event: JarvisRpcEvent): TaskState {
  if (!isRecord(event.data) || !Array.isArray(event.data.messages)) {
    return appendDiagnostic(state, "Jarvis returned malformed session history", event);
  }

  let sequence = state.sequence;
  const timeline: TimelineItem[] = [];
  for (const message of event.data.messages) {
    if (!isRecord(message) || (message.role !== "user" && message.role !== "assistant")) continue;
    const text = extractMessageText(message);
    if (!text) continue;
    sequence += 1;
    const forkEntryId = typeof message.entryId === "string" && message.entryId.length > 0 ? message.entryId : undefined;
    timeline.push(message.role === "user"
      ? { id: `history-user-${sequence}`, kind: "user", text, ...(forkEntryId ? { forkEntryId } : {}), raw: message }
      : { id: `history-assistant-${sequence}`, kind: "assistant", text, status: "complete", raw: message });
  }

  const nextState = { ...state, sequence, timeline, activeAssistantId: null };
  return state.forkMessages.length > 0 ? applyForkMessages(nextState, state.forkMessages) : nextState;
}

function ensureAssistant(state: TaskState, raw: JarvisRpcEvent): [TaskState, string] {
  if (state.activeAssistantId) return [state, state.activeAssistantId];
  const sequence = state.sequence + 1;
  const id = `assistant-${sequence}`;
  const item: AssistantTimelineItem = { id, kind: "assistant", text: "", status: "streaming", raw };
  return [{ ...state, sequence, activeAssistantId: id, timeline: [...state.timeline, item] }, id];
}

function handleRuntimeEvent(state: TaskState, event: JarvisRpcEvent): TaskState {
  switch (event.type) {
    case "agent_start":
      return { ...state, runtime: { ...state.runtime, status: "busy" } };
    case "runtime.retry":
      if (
        (event.phase !== "idle" && event.phase !== "waiting" && event.phase !== "failed") ||
        typeof event.attempt !== "number" || event.attempt < 0 ||
        typeof event.maxAttempts !== "number" || event.maxAttempts < 0 ||
        typeof event.delayMs !== "number" || event.delayMs < 0 ||
        (event.autoEnabled !== null && typeof event.autoEnabled !== "boolean") ||
        (event.errorMessage !== null && typeof event.errorMessage !== "string") ||
        (event.finalError !== null && typeof event.finalError !== "string")
      ) {
        return appendDiagnostic(state, "Malformed runtime retry snapshot", event);
      }
      return {
        ...state,
        runtime: {
          ...state.runtime,
          retry: {
            autoEnabled: event.autoEnabled,
            phase: event.phase,
            attempt: event.attempt,
            maxAttempts: event.maxAttempts,
            delayMs: event.delayMs,
            errorMessage: event.errorMessage,
            finalError: event.finalError,
          },
        },
      };
    case "queue_update": {
      const steering = parseRuntimeQueueItems(event.steering);
      const followUps = parseRuntimeQueueItems(event.followUp);
      return steering && followUps
        ? { ...state, steering, followUps }
        : appendDiagnostic(state, "Malformed runtime queue update", event);
    }
    case "message_start": {
      const role = isRecord(event.message) ? event.message.role : undefined;
      if (role !== "assistant") return state;
      const [next] = ensureAssistant(state, event);
      return next;
    }
    case "message_update": {
      const update = isRecord(event.assistantMessageEvent) ? event.assistantMessageEvent : null;
      if (update?.type !== "text_delta" || typeof update.delta !== "string") return state;
      const [next, assistantId] = ensureAssistant(state, event);
      return {
        ...next,
        runtime: { ...next.runtime, status: "busy" },
        timeline: replaceTimelineItem(next, assistantId, (item) =>
          item.kind === "assistant" ? { ...item, text: item.text + update.delta, raw: event } : item,
        ),
      };
    }
    case "message_end": {
      const assistantId = state.activeAssistantId;
      if (!assistantId) return state;
      const finalText = extractMessageText(event.message);
      return {
        ...state,
        activeAssistantId: null,
        timeline: replaceTimelineItem(state, assistantId, (item) =>
          item.kind === "assistant"
            ? { ...item, text: finalText || item.text, status: "complete", raw: event }
            : item,
        ),
      };
    }
    case "tool_execution_start": {
      if (typeof event.toolCallId !== "string" || typeof event.toolName !== "string") {
        return appendDiagnostic(state, "Malformed tool_execution_start event", event);
      }
      const id = `tool-${event.toolCallId}`;
      const item: ToolTimelineItem = {
        id,
        kind: "tool",
        toolName: event.toolName,
        status: "running",
        args: event.args,
        raw: event,
      };
      const exists = state.timeline.some((entry) => entry.id === id);
      return {
        ...state,
        runtime: { ...state.runtime, status: "busy" },
        timeline: exists ? replaceTimelineItem(state, id, () => item) : [...state.timeline, item],
      };
    }
    case "tool_execution_update": {
      if (typeof event.toolCallId !== "string") return appendDiagnostic(state, "Malformed tool_execution_update event", event);
      const id = `tool-${event.toolCallId}`;
      return { ...state, timeline: replaceTimelineItem(state, id, (item) => ({ ...item, raw: event })) };
    }
    case "tool_execution_end": {
      if (typeof event.toolCallId !== "string") return appendDiagnostic(state, "Malformed tool_execution_end event", event);
      const id = `tool-${event.toolCallId}`;
      return {
        ...state,
        timeline: replaceTimelineItem(state, id, (item) =>
          item.kind === "tool"
            ? {
                ...item,
                toolName: typeof event.toolName === "string" ? event.toolName : item.toolName,
                status: event.isError === true ? "failed" : "succeeded",
                result: event.result,
                raw: event,
              }
            : item,
        ),
      };
    }
    case "extension_ui_request": {
      if (typeof event.id !== "string" || typeof event.method !== "string") {
        return appendDiagnostic(state, "Malformed extension_ui_request event", event);
      }
      if (!["confirm", "select", "input", "editor"].includes(event.method)) {
        return appendDiagnostic(state, `Runtime UI notice: ${event.method}`, event, "info");
      }
      const id = `approval-${event.id}`;
      const parsedResolution = parseNativeApprovalResolution(event, event.method);
      const approval = {
        id,
        kind: "approval" as const,
        requestId: event.id,
        method: event.method,
        title: typeof event.title === "string" ? event.title : "Jarvis needs input",
        message: typeof event.message === "string" ? event.message : undefined,
        status: parsedResolution.resolution ? "answered" as const : "pending" as const,
        resolution: parsedResolution.resolution,
        raw: event,
      };
      const next = state.timeline.some((item) => item.id === id)
        ? { ...state, timeline: replaceTimelineItem(state, id, () => approval) }
        : { ...state, sequence: state.sequence + 1, timeline: [...state.timeline, approval] };
      return parsedResolution.present && !parsedResolution.resolution
        ? appendDiagnostic(next, "Malformed native approval resolution", event)
        : next;
    }
    case "agent_end":
      return {
        ...state,
        activeAssistantId: null,
        runtime: { ...state.runtime, status: "ready" },
        steering: [],
        followUps: [],
        timeline: state.timeline.map((item) =>
          item.kind === "assistant" && item.status === "streaming" ? { ...item, status: "complete" } : item,
        ),
      };
    case "response":
      if (event.command === "get_messages" && event.success === true) return restoreMessageHistory(state, event);
      if (event.success === false) {
        const sequence = state.sequence + 1;
        return {
          ...state,
          sequence,
          timeline: [
            ...state.timeline,
            {
              id: `error-${sequence}`,
              kind: "error",
              text: typeof event.error === "string" ? event.error : "Jarvis command failed",
              recoverable: true,
              raw: event,
            },
          ],
        };
      }
      return state;
    default:
      return appendDiagnostic(state, `Unsupported runtime event: ${event.type}`, event, "info");
  }
}

export function taskReducer(state: TaskState, action: TaskAction): TaskState {
  if (action.type === "clear-timeline") return { ...state, timeline: [], activeAssistantId: null };
  if (action.type === "extension-resolved") {
    return {
      ...state,
      timeline: state.timeline.map((item) =>
        item.kind === "approval" && item.requestId === action.requestId ? { ...item, status: "answered" } : item,
      ),
    };
  }
  if (action.type === "prompt-sent") {
    return {
      ...state,
      runtime: { ...state.runtime, status: "busy" },
      timeline: [...state.timeline, { id: action.id, kind: "user", text: action.text }],
    };
  }

  const event = action.event;
  switch (event.type) {
    case "host.ready":
      return { ...state, hostReady: true };
    case "host.ack":
    case "runtime.settings":
    case "review.snapshot":
    case "artifact.snapshot":
    case "artifact.preview":
    case "orchestration.snapshot":
      return state;
    case "workspace.snapshot": {
      const project = event.projects.find((candidate) => candidate.id === event.selectedProjectId) ?? null;
      const thread = event.threads.find((candidate) =>
        candidate.id === event.selectedThreadId && candidate.projectId === project?.id,
      ) ?? null;
      const selectionChanged = state.thread?.id !== thread?.id || state.project?.id !== project?.id;
      return selectionChanged
        ? {
            ...createInitialTaskState(),
            hostReady: state.hostReady,
            projects: event.projects,
            threads: event.threads,
            project,
            thread,
          }
        : { ...state, projects: event.projects, threads: event.threads, project, thread };
    }
    case "runtime.retry":
      if (!eventMatchesSelection(state, event.projectPath, event.threadId)) return state;
      if (
        (event.phase !== "idle" && event.phase !== "waiting" && event.phase !== "failed") ||
        !Number.isInteger(event.attempt) || event.attempt < 0 ||
        !Number.isInteger(event.maxAttempts) || event.maxAttempts < 0 ||
        !Number.isInteger(event.delayMs) || event.delayMs < 0 ||
        (event.autoEnabled !== null && typeof event.autoEnabled !== "boolean") ||
        (event.errorMessage !== null && typeof event.errorMessage !== "string") ||
        (event.finalError !== null && typeof event.finalError !== "string")
      ) {
        return appendDiagnostic(state, "Malformed runtime retry snapshot", event);
      }
      return {
        ...state,
        runtime: { ...state.runtime, retry: {
          autoEnabled: event.autoEnabled,
          phase: event.phase,
          attempt: event.attempt,
          maxAttempts: event.maxAttempts,
          delayMs: event.delayMs,
          errorMessage: event.errorMessage,
          finalError: event.finalError,
        } },
      };
    case "runtime.stats":
      return eventMatchesSelection(state, event.projectPath, event.threadId)
        ? { ...state, stats: event, statsUpdatedAt: Date.now() }
        : state;
    case "runtime.lastAssistantText":
      return eventMatchesSelection(state, event.projectPath, event.threadId)
        ? { ...state, lastAssistantText: { text: event.text, updatedAt: event.updatedAt } }
        : state;
    case "runtime.forkMessages":
      if (!eventMatchesSelection(state, event.projectPath, event.threadId)) return state;
      if (event.messages.length > 512 || event.messages.some((message) =>
        typeof message.entryId !== "string" || message.entryId.trim().length === 0 || message.entryId.length > 200 ||
        typeof message.text !== "string" || message.text.trim().length === 0 || message.text.length > 20_000
      )) {
        return appendDiagnostic(state, "Malformed fork message index", event);
      }
      return applyForkMessages(state, event.messages);
    case "runtime.commands":
      if (!eventMatchesSelection(state, event.projectPath, event.threadId)) return state;
      if (event.commands.length > 128 || event.commands.some((command) =>
        typeof command.name !== "string" || command.name.trim().length === 0 || command.name.length > 128 ||
        typeof command.description !== "string" || command.description.trim().length === 0 || command.description.length > 500 ||
        !["extension", "prompt", "skill"].includes(command.source) ||
        (command.sourceInfo !== null && (typeof command.sourceInfo !== "string" || command.sourceInfo.length > 500))
      )) {
        return appendDiagnostic(state, "Malformed runtime command catalog", event);
      }
      return { ...state, runtimeCommands: event.commands };
    case "runtime.status":
      return eventMatchesSelection(state, event.projectPath, event.threadId)
        ? {
            ...state,
            runtime: { ...state.runtime, status: event.status, detail: event.detail },
            steering: ["ready", "stopped", "failed"].includes(event.status) ? [] : state.steering,
            followUps: ["ready", "stopped", "failed"].includes(event.status) ? [] : state.followUps,
          }
        : state;
    case "runtime.event":
      return eventMatchesSelection(state, event.projectPath, event.threadId) ? handleRuntimeEvent(state, event.event) : state;
    case "runtime.stderr":
      return eventMatchesSelection(state, event.projectPath, event.threadId)
        ? appendDiagnostic(state, event.line, event, "warning")
        : state;
    case "runtime.exit":
      return eventMatchesSelection(state, event.projectPath, event.threadId)
        ? {
            ...state,
            activeAssistantId: null,
            runtime: {
              ...state.runtime,
              status: event.expected ? "stopped" : "failed",
              detail: `Runtime exited (${event.code ?? "signal"})`,
              retry: { ...state.runtime.retry, phase: "idle" },
            },
            steering: [],
            followUps: [],
          }
        : state;
    case "host.error": {
      const sequence = state.sequence + 1;
      const runtimeFailed = event.code.startsWith("runtime-") && event.code !== "runtime-protocol" &&
        !event.code.startsWith("runtime-settings-") && event.code !== "runtime-model-not-found" &&
        event.code !== "runtime-thinking-level-unsupported";
      return {
        ...state,
        sequence,
        runtime: runtimeFailed
          ? { ...state.runtime, status: "failed", detail: event.message, retry: { ...state.runtime.retry, phase: "idle" } }
          : state.runtime,
        steering: runtimeFailed ? [] : state.steering,
        followUps: runtimeFailed ? [] : state.followUps,
        timeline: [
          ...state.timeline,
          {
            id: `error-${sequence}`,
            kind: "error",
            text: event.message,
            recoverable: event.recoverable,
          },
        ],
      };
    }
    default:
      return state;
  }

  return state;
}
