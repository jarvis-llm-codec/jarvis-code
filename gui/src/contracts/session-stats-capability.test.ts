import { describe, expect, it } from "vitest";
import { HOST_CONTRACT_VERSION } from "./host-contract";
import { parseHostCommand, parseHostEvent } from "./validators";

const scope = { projectPath: "/tmp/demo", threadId: "thread-1" };

const stats = {
  sessionId: "session-1",
  userMessages: 2,
  assistantMessages: 3,
  toolCalls: 4,
  toolResults: 4,
  totalMessages: 9,
  tokens: { input: 100, output: 50, cacheRead: 20, cacheWrite: 10, total: 180 },
  cost: 0.42,
};

describe("session stats capability", () => {
  it("accepts a scoped runtime.stats.refresh command", () => {
    expect(parseHostCommand({
      id: "stats-1",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.stats.refresh",
      projectId: "project-1",
      threadId: "thread-1",
    })).toMatchObject({ type: "runtime.stats.refresh", projectId: "project-1", threadId: "thread-1" });
  });

  it("rejects stats refresh without a selected thread scope", () => {
    expect(parseHostCommand({
      id: "stats-1",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.stats.refresh",
      projectId: "project-1",
      threadId: "",
    })).toBeNull();
  });

  it("accepts bounded runtime.stats events with optional context usage", () => {
    expect(parseHostEvent({
      type: "runtime.stats",
      ...scope,
      ...stats,
      contextUsage: { tokens: 120, contextWindow: 200_000, percent: 0.06 },
    })).toMatchObject({ type: "runtime.stats", tokens: stats.tokens, contextUsage: { percent: 0.06 } });
  });

  it("rejects stats events with inconsistent negative counters", () => {
    expect(parseHostEvent({
      type: "runtime.stats",
      ...scope,
      ...stats,
      toolCalls: -1,
    })).toBeNull();
  });
});
