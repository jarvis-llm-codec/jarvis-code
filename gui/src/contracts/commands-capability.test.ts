import { describe, expect, it } from "vitest";
import { HOST_CONTRACT_VERSION } from "./host-contract";
import { parseHostCommand, parseHostEvent } from "./validators";

const project = { id: "project-1", path: "/tmp/project" };
const thread = { id: "thread-1" };

describe("runtime commands capability", () => {
  it("accepts only selected-scope command refresh requests", () => {
    const command = {
      id: "cmd-commands-refresh",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.commands.refresh",
      projectId: project.id,
      threadId: thread.id,
    };

    expect(parseHostCommand(command)).toEqual(command);
    expect(parseHostCommand({ ...command, projectId: "" })).toBeNull();
    expect(parseHostCommand({ ...command, threadId: undefined })).toBeNull();
  });

  it("accepts bounded command metadata and rejects malformed or oversized payloads", () => {
    const event = {
      type: "runtime.commands",
      projectPath: project.path,
      threadId: thread.id,
      commands: [
        { name: "review", description: "Review the current changes", source: "extension", sourceInfo: "local" },
        { name: "skill:tests", description: "Run focused tests", source: "skill", sourceInfo: null },
      ],
    };

    expect(parseHostEvent(event)).toEqual(event);
    expect(parseHostEvent({ ...event, commands: [{ ...event.commands[0], source: "unknown" }] })).toBeNull();
    expect(parseHostEvent({ ...event, commands: [{ ...event.commands[0], name: "x".repeat(129) }] })).toBeNull();
    expect(parseHostEvent({ ...event, commands: Array.from({ length: 129 }, () => event.commands[0]) })).toBeNull();
  });
});
