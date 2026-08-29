import { describe, expect, it } from "vitest";
import type { ProjectSummary, ThreadSummary } from "../../contracts/host-contract";
import { createInitialTaskState, taskReducer } from "./task-reducer";

const alphaProject: ProjectSummary = {
  id: "project-alpha",
  path: "/tmp/alpha",
  name: "alpha",
  available: true,
  lastOpenedAt: 100,
};
const betaProject = { ...alphaProject, id: "project-beta", path: "/tmp/beta", name: "beta", lastOpenedAt: 90 };
const alphaThread: ThreadSummary = {
  id: "thread-alpha",
  projectId: alphaProject.id,
  title: "Alpha task",
  sessionId: "session-alpha",
  sessionPath: "/tmp/alpha-session.jsonl",
  approvalPolicy: "manual" as const,
  status: "idle" as const,
  createdAt: 100,
  updatedAt: 110,
};
const secondThread = { ...alphaThread, id: "thread-second", title: "Second task", sessionId: undefined, sessionPath: undefined };

function selectWorkspace(thread = alphaThread) {
  return {
    type: "workspace.snapshot" as const,
    projects: [alphaProject, betaProject],
    threads: [thread, secondThread],
    selectedProjectId: alphaProject.id,
    selectedThreadId: thread.id,
  };
}

function runtimeEvent(event: Record<string, unknown>, projectPath = alphaProject.path, threadId = alphaThread.id) {
  return { type: "runtime.event" as const, projectPath, threadId, event: event as { type: string } };
}

describe("taskReducer", () => {
  it("restores project and thread selection from a workspace snapshot", () => {
    const state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });

    expect(state.project).toMatchObject({ id: alphaProject.id, path: alphaProject.path });
    expect(state.thread).toMatchObject({ id: alphaThread.id, sessionId: "session-alpha" });
    expect(state.projects).toHaveLength(2);
    expect(state.threads).toHaveLength(2);
  });

  it("gates runtime events to both the selected project and selected thread", () => {
    let state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });
    state = taskReducer(state, {
      type: "host-event",
      event: { type: "runtime.status", projectPath: alphaProject.path, threadId: secondThread.id, status: "ready" },
    });
    state = taskReducer(state, {
      type: "host-event",
      event: { type: "runtime.status", projectPath: betaProject.path, threadId: alphaThread.id, status: "ready" },
    });
    expect(state.runtime.status).toBe("stopped");
  });

  it("hydrates durable user and assistant history from Jarvis RPC", () => {
    let state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });
    state = taskReducer(state, {
      type: "host-event",
      event: runtimeEvent({
        type: "response",
        command: "get_messages",
        success: true,
        data: {
          messages: [
            { role: "user", entryId: "entry-42", content: "Inspect the app" },
            { role: "assistant", content: [{ type: "text", text: "The app is ready." }] },
            { role: "toolResult", content: [{ type: "text", text: "ignored" }] },
          ],
        },
      }),
    });

    expect(state.timeline).toEqual([
      expect.objectContaining({ kind: "user", text: "Inspect the app", forkEntryId: "entry-42" }),
      expect.objectContaining({ kind: "assistant", text: "The app is ready.", status: "complete" }),
    ]);
  });

  it("hydrates fork entry IDs from the scoped RPC instead of AgentMessage fields", () => {
    let state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });
    state = taskReducer(state, {
      type: "host-event",
      event: runtimeEvent({
        type: "response",
        command: "get_messages",
        success: true,
        data: {
          messages: [
            { role: "user", content: "Inspect the app" },
            { role: "assistant", content: [{ type: "text", text: "The app is ready." }] },
            { role: "user", content: "Fix the test" },
          ],
        },
      }),
    });
    expect(state.timeline.filter((item) => item.kind === "user")).toHaveLength(2);
    expect(state.timeline.filter((item) => item.kind === "user").every((item) => !item.forkEntryId)).toBe(true);

    state = taskReducer(state, {
      type: "host-event",
      event: { type: "runtime.forkMessages", projectPath: alphaProject.path, threadId: alphaThread.id,
        messages: [
          { entryId: "entry-1", text: "Inspect the app" },
          { entryId: "entry-2", text: "Fix the test" },
        ] },
    });

    expect(state.timeline).toEqual([
      expect.objectContaining({ kind: "user", text: "Inspect the app", forkEntryId: "entry-1" }),
      expect.objectContaining({ kind: "assistant", text: "The app is ready." }),
      expect.objectContaining({ kind: "user", text: "Fix the test", forkEntryId: "entry-2" }),
    ]);
  });

  it("ignores fork messages from a stale project or thread", () => {
    let state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });
    state = taskReducer(state, {
      type: "host-event",
      event: { type: "runtime.forkMessages", projectPath: betaProject.path, threadId: alphaThread.id,
        messages: [{ entryId: "stale", text: "Inspect the app" }] },
    });

    expect(state.timeline).toHaveLength(0);
  });

  it("clears thread-local activity when the selected thread changes", () => {
    let state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });
    state = taskReducer(state, { type: "prompt-sent", id: "prompt-1", text: "Inspect" });
    state = taskReducer(state, {
      type: "host-event",
      event: { ...selectWorkspace(secondThread), selectedThreadId: secondThread.id },
    });

    expect(state.thread?.id).toBe(secondThread.id);
    expect(state.timeline).toHaveLength(0);
    expect(state.diagnostics).toHaveLength(0);
    expect(state.runtime.status).toBe("stopped");
  });

  it("records a prompt and streams one assistant message in place", () => {
    let state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });
    state = taskReducer(state, {
      type: "host-event",
      event: { type: "runtime.status", projectPath: alphaProject.path, threadId: alphaThread.id, status: "ready" },
    });
    state = taskReducer(state, { type: "prompt-sent", id: "prompt-1", text: "Inspect the app" });
    state = taskReducer(state, { type: "host-event", event: runtimeEvent({
      type: "message_update",
      assistantMessageEvent: { type: "text_delta", delta: "Hello " },
    }) });
    state = taskReducer(state, { type: "host-event", event: runtimeEvent({
      type: "message_update",
      assistantMessageEvent: { type: "text_delta", delta: "world" },
    }) });

    expect(state.timeline).toHaveLength(2);
    expect(state.timeline[0]).toMatchObject({ kind: "user", text: "Inspect the app" });
    expect(state.timeline[1]).toMatchObject({ kind: "assistant", text: "Hello world", status: "streaming" });
  });

  it("tracks only the selected thread's authoritative steering and follow-up queues", () => {
    let state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });
    state = taskReducer(state, { type: "host-event", event: runtimeEvent({
      type: "queue_update",
      steering: ["Prioritize the failing test"],
      followUp: ["Check tests", "Summarize the diff"],
    }) });
    expect(state.steering).toEqual(["Prioritize the failing test"]);
    expect(state.followUps).toEqual(["Check tests", "Summarize the diff"]);

    state = taskReducer(state, { type: "host-event", event: runtimeEvent({
      type: "queue_update",
      steering: ["Wrong steering"],
      followUp: ["Wrong thread"],
    }, alphaProject.path, secondThread.id) });
    expect(state.steering).toEqual(["Prioritize the failing test"]);
    expect(state.followUps).toEqual(["Check tests", "Summarize the diff"]);

    state = taskReducer(state, { type: "host-event", event: runtimeEvent({
      type: "queue_update",
      steering: [],
      followUp: [],
    }) });
    expect(state.steering).toEqual([]);
    expect(state.followUps).toEqual([]);
  });

  it("stores the selected runtime's last assistant text and ignores stale scope updates", () => {
    let state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });
    state = taskReducer(state, {
      type: "host-event",
      event: {
        type: "runtime.lastAssistantText",
        projectPath: alphaProject.path,
        threadId: alphaThread.id,
        text: "The app is ready.",
        updatedAt: 123,
      },
    });

    expect(state.lastAssistantText).toEqual({ text: "The app is ready.", updatedAt: 123 });

    state = taskReducer(state, {
      type: "host-event",
      event: {
        type: "runtime.lastAssistantText",
        projectPath: betaProject.path,
        threadId: secondThread.id,
        text: "Wrong thread",
        updatedAt: 456,
      },
    });

    expect(state.lastAssistantText).toEqual({ text: "The app is ready.", updatedAt: 123 });
  });

  it("tracks only the selected thread's authoritative steering and follow-up queues", () => {
    let state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });
    state = taskReducer(state, { type: "host-event", event: runtimeEvent({
      type: "queue_update",
      steering: ["Keep steering"],
      followUp: ["Keep follow-up"],
    }) });

    for (const queues of [
      { steering: [""], followUp: ["valid"] },
      { steering: ["valid"], followUp: ["x".repeat(20_001)] },
      { steering: Array.from({ length: 51 }, (_, index) => `item-${index}`), followUp: [] },
      { steering: ["valid"], followUp: ["valid", 42] },
    ]) {
      state = taskReducer(state, { type: "host-event", event: runtimeEvent({
        type: "queue_update",
        ...queues,
      }) });
      expect(state.steering).toEqual(["Keep steering"]);
      expect(state.followUps).toEqual(["Keep follow-up"]);
      expect(state.diagnostics.at(-1)).toMatchObject({ message: "Malformed runtime queue update" });
    }

    state = taskReducer(state, { type: "host-event", event: runtimeEvent({ type: "agent_end" }) });
    expect(state.steering).toEqual([]);
    expect(state.followUps).toEqual([]);

    state = taskReducer(state, { type: "host-event", event: runtimeEvent({
      type: "queue_update",
      steering: ["Clear steering on failure"],
      followUp: ["Clear follow-up on failure"],
    }) });
    state = taskReducer(state, {
      type: "host-event",
      event: { type: "runtime.status", projectPath: alphaProject.path, threadId: alphaThread.id, status: "failed" },
    });
    expect(state.steering).toEqual([]);
    expect(state.followUps).toEqual([]);

    state = taskReducer(state, { type: "host-event", event: runtimeEvent({
      type: "queue_update",
      steering: ["Clear steering on exit"],
      followUp: ["Clear follow-up on exit"],
    }) });
    state = taskReducer(state, {
      type: "host-event",
      event: {
        type: "runtime.exit",
        projectPath: alphaProject.path,
        threadId: alphaThread.id,
        code: 0,
        expected: true,
      },
    });
    expect(state.steering).toEqual([]);
    expect(state.followUps).toEqual([]);
  });

  it("tracks scoped retry progress and rejects malformed snapshots atomically", () => {
    let state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });
    const retry = (snapshot: Record<string, unknown>, projectPath = alphaProject.path, threadId = alphaThread.id) => ({
      type: "runtime.retry" as const,
      projectPath,
      threadId,
      ...snapshot,
    });

    state = taskReducer(state, { type: "host-event", event: retry({
      autoEnabled: true, phase: "waiting", attempt: 1, maxAttempts: 3, delayMs: 250,
      errorMessage: "Provider timeout", finalError: null,
    }) as never });
    expect(state.runtime.retry).toEqual(expect.objectContaining({ phase: "waiting", attempt: 1, maxAttempts: 3 }));

    state = taskReducer(state, { type: "host-event", event: retry({
      autoEnabled: true, phase: "failed", attempt: 3, maxAttempts: 3, delayMs: 0,
      errorMessage: null, finalError: "Provider timeout",
    }) as never });
    expect(state.runtime.retry.phase).toBe("failed");
    expect(state.runtime.retry.finalError).toBe("Provider timeout");

    state = taskReducer(state, { type: "host-event", event: retry({
      autoEnabled: "yes", phase: "waiting", attempt: 4, maxAttempts: 3, delayMs: -1,
      errorMessage: "bad", finalError: null,
    }) as never });
    expect(state.runtime.retry.phase).toBe("failed");
    expect(state.diagnostics.at(-1)).toMatchObject({ message: "Malformed runtime retry snapshot" });

    state = taskReducer(state, { type: "host-event", event: retry({
      autoEnabled: false, phase: "idle", attempt: 0, maxAttempts: 0, delayMs: 0,
      errorMessage: null, finalError: null,
    }, alphaProject.path, secondThread.id) as never });
    expect(state.runtime.retry.phase).toBe("failed");
  });

  it("normalizes tool and approval lifecycles inside the active thread", () => {
    let state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });
    state = taskReducer(state, { type: "host-event", event: runtimeEvent({
      type: "tool_execution_start",
      toolCallId: "tool-7",
      toolName: "read",
      args: { path: "a.ts" },
    }) });
    state = taskReducer(state, { type: "host-event", event: runtimeEvent({
      type: "tool_execution_end",
      toolCallId: "tool-7",
      toolName: "read",
      result: { content: "ok" },
      isError: false,
    }) });
    state = taskReducer(state, { type: "host-event", event: runtimeEvent({
      type: "extension_ui_request",
      id: "approval-1",
      method: "confirm",
      title: "Continue?",
    }) });
    state = taskReducer(state, { type: "extension-resolved", requestId: "approval-1" });

    expect(state.timeline[0]).toMatchObject({ id: "tool-tool-7", status: "succeeded" });
    expect(state.timeline[1]).toMatchObject({ kind: "approval", status: "answered" });
  });

  it("marks native automatic approval decisions as answered and auditable", () => {
    let state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });
    state = taskReducer(state, { type: "host-event", event: runtimeEvent({
      type: "extension_ui_request",
      id: "approval-auto",
      method: "confirm",
      title: "Continue?",
      nativeResolution: { policy: "auto", decision: "approved" },
    }) });

    expect(state.timeline.at(-1)).toMatchObject({
      kind: "approval",
      status: "answered",
      resolution: { policy: "auto", decision: "approved" },
    });
  });

  it.each([
    ["confirm", { policy: "auto", decision: "declined" }],
    ["confirm", { policy: "skip", decision: "approved" }],
    ["confirm", { policy: "skip", decision: "cancelled" }],
    ["select", { policy: "skip", decision: "declined" }],
    ["confirm", { policy: "manual", decision: "approved" }],
    ["confirm", { policy: "auto" }],
    ["confirm", "auto-approved"],
  ])("diagnoses impossible native resolution metadata for %s requests", (method, nativeResolution) => {
    let state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });
    state = taskReducer(state, { type: "host-event", event: runtimeEvent({
      type: "extension_ui_request",
      id: `approval-invalid-${method}`,
      method,
      title: "Continue?",
      nativeResolution,
    }) });

    expect(state.timeline.at(-1)).toMatchObject({ kind: "approval", status: "pending" });
    expect(state.diagnostics.at(-1)).toMatchObject({
      level: "warning",
      message: "Malformed native approval resolution",
    });
  });

  it("surfaces rejected RPC commands and runtime failures", () => {
    let state = taskReducer(createInitialTaskState(), { type: "host-event", event: selectWorkspace() });
    state = taskReducer(state, { type: "host-event", event: runtimeEvent({
      type: "response",
      command: "prompt",
      success: false,
      error: "Prompt rejected",
    }) });
    expect(state.timeline.at(-1)).toMatchObject({ kind: "error", text: "Prompt rejected" });

    state = taskReducer(state, {
      type: "host-event",
      event: {
        type: "runtime.exit",
        projectPath: alphaProject.path,
        threadId: alphaThread.id,
        code: 1,
        expected: false,
      },
    });
    expect(state.runtime.status).toBe("failed");
  });
});
