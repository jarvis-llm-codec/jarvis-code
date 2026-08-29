import { describe, expect, it } from "vitest";
import { HOST_CONTRACT_VERSION, type HostCommandInput } from "./host-contract";
import { parseHostCommand } from "./validators";

describe("clone capability contract", () => {
  it("accepts a scoped clone command without renderer session paths", () => {
    const command: HostCommandInput = {
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.clone",
      projectId: "project-1",
      threadId: "thread-1",
    };

    expect(parseHostCommand({ id: "clone-1", ...command })).toEqual({
      id: "clone-1",
      ...command,
    });
  });

  it("accepts a fork command with an opaque history entry id", () => {
    const command: HostCommandInput = {
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.fork",
      projectId: "project-1",
      threadId: "thread-1",
      entryId: "entry-42",
    };

    expect(parseHostCommand({ id: "fork-1", ...command })).toEqual({
      id: "fork-1",
      ...command,
    });
  });

  it("rejects a fork command without the selected thread scope", () => {
    expect(parseHostCommand({
      id: "fork-2",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.fork",
      projectId: "project-1",
      entryId: "entry-42",
    })).toBeNull();
  });

  it("rejects a fork command with an empty entry id", () => {
    expect(parseHostCommand({
      id: "fork-3",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.fork",
      projectId: "project-1",
      threadId: "thread-1",
      entryId: "   ",
    })).toBeNull();
  });

  it("rejects a clone command without the selected thread scope", () => {
    expect(parseHostCommand({
      id: "clone-2",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.clone",
      projectId: "project-1",
    })).toBeNull();
  });
});
