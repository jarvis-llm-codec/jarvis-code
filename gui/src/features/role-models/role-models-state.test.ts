import { describe, expect, it } from "vitest";

import { createInitialRoleModelsState, roleModelsReducer } from "./role-models-state";
import type { RoleModelsSnapshot } from "../../contracts/host-contract";

const snapshot = (): RoleModelsSnapshot & { type: "runtime.roleModels.snapshot"; projectPath: string; threadId: string } => ({
  type: "runtime.roleModels.snapshot",
  projectPath: "/p",
  threadId: "t1",
  availableModels: [
    { provider: "openai", id: "gpt-5.6-sol", name: "GPT-5.6 Sol", reasoning: true, supportedThinkingLevels: ["low", "high"] },
  ],
  slots: [
    { role: "chat", currentModel: { provider: "openai", id: "gpt-5.6-sol", name: "GPT-5.6 Sol", reasoning: true }, variant: "medium" },
    { role: "subagent", currentModel: { provider: "openai", id: "gpt-5.4-mini", name: "GPT-5.4 Mini", reasoning: true }, variant: "low" },
    { role: "encoder", currentModel: { provider: "openai", id: "gpt-5.4-mini", name: "GPT-5.4 Mini", reasoning: true }, variant: "low" },
  ],
});

describe("roleModelsReducer", () => {
  it("flags loading on refresh, then a snapshot populates slots + catalog", () => {
    let state = createInitialRoleModelsState();
    state = roleModelsReducer(state, { type: "refresh-requested" });
    expect(state.loading).toBe(true);

    state = roleModelsReducer(state, { type: "host-event", event: snapshot() });
    expect(state.loading).toBe(false);
    expect(state.slots).toHaveLength(3);
    expect(state.slots.map((s) => s.role)).toEqual(["chat", "subagent", "encoder"]);
    expect(state.availableModels).toHaveLength(1);
  });

  it("tracks an applying role and clears it on the next snapshot", () => {
    let state = createInitialRoleModelsState();
    state = roleModelsReducer(state, { type: "set-requested", role: "subagent" });
    expect(state.applying).toEqual(["subagent"]);
    state = roleModelsReducer(state, { type: "set-requested", role: "subagent" });
    expect(state.applying).toEqual(["subagent"]);

    state = roleModelsReducer(state, { type: "host-event", event: snapshot() });
    expect(state.applying).toEqual([]);
  });

  it("ignores unrelated events", () => {
    const state = createInitialRoleModelsState();
    const next = roleModelsReducer(state, {
      type: "host-event",
      event: { type: "accounts.snapshot", scanning: false, accounts: [] },
    });
    expect(next).toBe(state);
  });
});
