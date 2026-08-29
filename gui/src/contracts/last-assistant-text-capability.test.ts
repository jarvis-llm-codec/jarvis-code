import { describe, expect, it } from "vitest";
import { HOST_CONTRACT_VERSION } from "./host-contract";
import { parseHostCommand, parseHostEvent } from "./validators";

describe("last assistant text capability contract", () => {
  it("accepts a scoped last-assistant-text refresh command", () => {
    const command = {
      id: "last-assistant-text-1",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.lastAssistantText.refresh",
      projectId: "project-1",
      threadId: "thread-1",
    };

    expect(parseHostCommand(command)).toEqual(command);
    expect(parseHostCommand({ ...command, projectId: "" })).toBeNull();
    expect(parseHostCommand({ ...command, threadId: undefined })).toBeNull();
  });

  it("accepts bounded scoped last assistant text and rejects malformed payloads", () => {
    const event = {
      type: "runtime.lastAssistantText",
      projectPath: "/tmp/project",
      threadId: "thread-1",
      text: "The app is ready.",
      updatedAt: 123,
    };

    expect(parseHostEvent(event)).toEqual(event);
    expect(parseHostEvent({ ...event, text: "" })).toBeNull();
    expect(parseHostEvent({ ...event, text: "x".repeat(20_001) })).toBeNull();
    expect(parseHostEvent({ ...event, updatedAt: Number.NaN })).toBeNull();
  });
});
