import { describe, expect, it } from "vitest";
import { HOST_CONTRACT_VERSION, type HostCommandInput } from "./host-contract";
import { parseHostCommand } from "./validators";

describe("new session capability", () => {
  it("accepts a scoped runtime.newSession command without renderer session paths", () => {
    const command: HostCommandInput = {
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.newSession",
      projectId: "project-1",
      threadId: "thread-1",
    };

    expect(parseHostCommand({ id: "new-session-1", ...command })).toEqual({
      id: "new-session-1",
      ...command,
    });
  });

  it("rejects a new session command without the selected thread scope", () => {
    expect(parseHostCommand({
      id: "new-session-2",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.newSession",
      projectId: "project-1",
    })).toBeNull();
  });
});
