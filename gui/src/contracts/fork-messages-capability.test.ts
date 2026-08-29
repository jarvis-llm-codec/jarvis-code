import { describe, expect, it } from "vitest";
import { HOST_CONTRACT_VERSION } from "./host-contract";
import { parseHostCommand, parseHostEvent } from "./validators";

describe("fork messages capability contract", () => {
  it("accepts a scoped fork-messages refresh command", () => {
    const command = {
      id: "fork-messages-1",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.forkMessages",
      projectId: "project-1",
      threadId: "thread-1",
    };

    expect(parseHostCommand(command)).toEqual(command);
  });

  it("accepts bounded scoped fork messages and rejects malformed payloads", () => {
    const event = {
      type: "runtime.forkMessages",
      projectPath: "/tmp/project",
      threadId: "thread-1",
      messages: [{ entryId: "entry-1", text: "Inspect the app" }],
    };

    expect(parseHostEvent(event)).toEqual(event);
    expect(parseHostEvent({ ...event, messages: [{ entryId: "", text: "Inspect the app" }] })).toBeNull();
    expect(parseHostEvent({ ...event, messages: Array.from({ length: 513 }, () => event.messages[0]) })).toBeNull();
    expect(parseHostEvent({ ...event, messages: [{ entryId: "entry-1", text: "x".repeat(20_001) }] })).toBeNull();
  });
});
