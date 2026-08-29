import { describe, expect, it } from "vitest";
import { HOST_CONTRACT_VERSION } from "./host-contract";
import { parseHostCommand } from "./validators";

describe("export_html capability contract", () => {
  it("accepts only a scoped native export command without a renderer path", () => {
    expect(parseHostCommand({
      id: "export-html-1",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.exportHtml",
      projectId: "project-1",
      threadId: "thread-1",
    })).toEqual({
      id: "export-html-1",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.exportHtml",
      projectId: "project-1",
      threadId: "thread-1",
    });
  });

  it("rejects renderer-supplied export destinations", () => {
    expect(parseHostCommand({
      id: "export-html-path",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.exportHtml",
      projectId: "project-1",
      threadId: "thread-1",
      path: "/tmp/renderer-chosen.html",
    })).toBeNull();
  });
});
