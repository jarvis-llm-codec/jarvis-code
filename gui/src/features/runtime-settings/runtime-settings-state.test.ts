import { describe, expect, it } from "vitest";
import type { HostEvent, RuntimeSettingsSnapshot } from "../../contracts/host-contract";
import {
  createInitialRuntimeSettingsState,
  modelKey,
  modelOptionLabels,
  nextModelKey,
  nextThinkingLevel,
  runtimeSettingsReducer,
} from "./runtime-settings-state";

const snapshot: RuntimeSettingsSnapshot = {
  currentModel: { provider: "anthropic", id: "claude-opus", name: "Opus", reasoning: true },
  thinkingLevel: "high",
  autoCompactionEnabled: true,
  availableModels: [
    {
      provider: "anthropic",
      id: "claude-opus",
      name: "Opus",
      reasoning: true,
      supportedThinkingLevels: ["off", "low", "high"],
    },
    {
      provider: "openai",
      id: "gpt-opus",
      name: "Opus",
      reasoning: true,
      supportedThinkingLevels: ["off", "medium", "high", "xhigh"],
    },
  ],
};

function settingsEvent(overrides: Partial<HostEvent> = {}): HostEvent {
  return {
    type: "runtime.settings",
    projectPath: "/tmp/project",
    threadId: "thread-1",
    ...snapshot,
    ...overrides,
  } as HostEvent;
}

describe("runtime settings state", () => {
  it("resets on scope changes and ignores stale settings events", () => {
    let state = createInitialRuntimeSettingsState();
    state = runtimeSettingsReducer(state, {
      type: "scope-selected",
      projectPath: "/tmp/project",
      threadId: "thread-1",
    });
    expect(state.phase).toBe("loading");

    state = runtimeSettingsReducer(state, {
      type: "host-event",
      event: settingsEvent({ threadId: "thread-other" }),
    });
    expect(state.snapshot).toBeNull();

    state = runtimeSettingsReducer(state, { type: "host-event", event: settingsEvent() });
    expect(state.phase).toBe("ready");
    expect(state.snapshot).toEqual(snapshot);

    state = runtimeSettingsReducer(state, {
      type: "scope-selected",
      projectPath: "/tmp/next",
      threadId: "thread-2",
    });
    expect(state.snapshot).toBeNull();
    expect(state.phase).toBe("loading");
  });

  it("keeps a mutation pending until an authoritative snapshot and preserves data on failure", () => {
    let state = runtimeSettingsReducer(createInitialRuntimeSettingsState(), {
      type: "scope-selected",
      projectPath: "/tmp/project",
      threadId: "thread-1",
    });
    state = runtimeSettingsReducer(state, { type: "host-event", event: settingsEvent() });
    state = runtimeSettingsReducer(state, {
      type: "mutation-requested",
      mutation: "model",
      commandId: "cmd-settings-model",
    });
    expect(state.phase).toBe("changing");
    expect(state.pendingMutation).toBe("model");

    const failed = runtimeSettingsReducer(state, {
      type: "host-event",
      event: {
        type: "host.error",
        commandId: "cmd-settings-model",
        code: "runtime-settings-rpc-failed",
        message: "Model rejected",
        recoverable: true,
      },
    });
    expect(failed.phase).toBe("error");
    expect(failed.pendingMutation).toBeNull();
    expect(failed.snapshot).toEqual(snapshot);
    expect(failed.error).toBe("Model rejected");

    const retried = runtimeSettingsReducer(failed, {
      type: "mutation-requested",
      mutation: "thinking",
      commandId: "cmd-settings-thinking",
    });
    const staleFailure = runtimeSettingsReducer(retried, {
      type: "host-event",
      event: {
        type: "host.error",
        commandId: "cmd-settings-old-thread",
        code: "runtime-settings-rpc-failed",
        message: "Stale failure",
        recoverable: true,
      },
    });
    expect(staleFailure).toBe(retried);

    const updated = runtimeSettingsReducer(retried, {
      type: "host-event",
      event: settingsEvent({ thinkingLevel: "low" }),
    });
    expect(updated.phase).toBe("ready");
    expect(updated.pendingMutation).toBeNull();
    expect(updated.snapshot?.thinkingLevel).toBe("low");
  });

  it("tracks auto-compaction changes until the host confirms the new snapshot", () => {
    let state = runtimeSettingsReducer(createInitialRuntimeSettingsState(), {
      type: "scope-selected",
      projectPath: "/tmp/project",
      threadId: "thread-1",
    });
    state = runtimeSettingsReducer(state, { type: "host-event", event: settingsEvent() });
    state = runtimeSettingsReducer(state, {
      type: "mutation-requested",
      mutation: "compaction",
      commandId: "cmd-settings-compaction",
    });
    expect(state.pendingMutation).toBe("compaction");
    expect(state.snapshot?.autoCompactionEnabled).toBe(true);

    const updated = runtimeSettingsReducer(state, {
      type: "host-event",
      event: settingsEvent({ autoCompactionEnabled: false }),
    });
    expect(updated.phase).toBe("ready");
    expect(updated.pendingMutation).toBeNull();
    expect(updated.snapshot?.autoCompactionEnabled).toBe(false);
  });

  it("uses provider and id as identity and disambiguates duplicate model names", () => {
    expect(modelKey(snapshot.availableModels[0])).toBe('["anthropic","claude-opus"]');
    expect(modelOptionLabels(snapshot.availableModels)).toEqual([
      { key: '["anthropic","claude-opus"]', label: "Opus · anthropic" },
      { key: '["openai","gpt-opus"]', label: "Opus · openai" },
    ]);
    expect(modelOptionLabels([{ ...snapshot.availableModels[0], name: "Claude" }])[0].label).toBe("Claude");
  });

  it("cycles through available models and wraps from the end", () => {
    expect(nextModelKey(snapshot.availableModels, snapshot.currentModel)).toBe('["openai","gpt-opus"]');
    expect(nextModelKey(snapshot.availableModels, { provider: "openai", id: "gpt-opus" })).toBe('["anthropic","claude-opus"]');
    expect(nextModelKey(snapshot.availableModels, { provider: "other", id: "missing" })).toBe('["anthropic","claude-opus"]');
    expect(nextModelKey([], snapshot.currentModel)).toBeNull();
    expect(nextModelKey([snapshot.availableModels[0]], snapshot.currentModel)).toBe('["anthropic","claude-opus"]');
  });

  it("cycles through supported thinking levels and wraps from the end", () => {
    const levels = snapshot.availableModels[1].supportedThinkingLevels;
    expect(nextThinkingLevel(levels, "medium")).toBe("high");
    expect(nextThinkingLevel(levels, "xhigh")).toBe("off");
    expect(nextThinkingLevel(levels, "missing" as never)).toBe("off");
    expect(nextThinkingLevel([], "high")).toBeNull();
    expect(nextThinkingLevel(["off"], "off")).toBe("off");
  });
});
