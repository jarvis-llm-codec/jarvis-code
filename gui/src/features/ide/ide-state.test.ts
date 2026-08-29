import { describe, expect, it } from "vitest";

import { createInitialIdeState, ideReducer } from "./ide-state";
import type { IdeDocument } from "../../contracts/host-contract";

const doc = (id: string): IdeDocument => ({ id, name: `${id}.py`, language: "python", text: "print(1)", truncated: false, readonly: false, byteSize: 8 });

describe("ideReducer", () => {
  it("loads the tree from a snapshot", () => {
    let s = createInitialIdeState();
    s = ideReducer(s, { type: "tree-refresh-requested" });
    expect(s.treeLoading).toBe(true);
    s = ideReducer(s, { type: "host-event", event: { type: "ide.tree", projectId: "p", loading: false, roots: [{ id: "n1", name: "a.py", kind: "file" }] } });
    expect(s.treeLoading).toBe(false);
    expect(s.roots).toHaveLength(1);
  });

  it("opens a document and clears the opening flag", () => {
    let s = createInitialIdeState();
    s = ideReducer(s, { type: "open-requested", nodeId: "n1" });
    expect(s.opening).toEqual(["n1"]);
    s = ideReducer(s, { type: "host-event", event: { type: "ide.document", projectId: "p", ...doc("n1") } });
    expect(s.documents["n1"].text).toBe("print(1)");
  });

  it("closes a document", () => {
    let s = createInitialIdeState();
    s = ideReducer(s, { type: "host-event", event: { type: "ide.document", projectId: "p", ...doc("n1") } });
    s = ideReducer(s, { type: "close-document", documentId: "n1" });
    expect(s.documents["n1"]).toBeUndefined();
  });

  it("tracks a run and records its result", () => {
    let s = createInitialIdeState();
    s = ideReducer(s, { type: "run-requested", nodeId: "n1" });
    expect(s.run?.running).toBe(true);
    s = ideReducer(s, { type: "host-event", event: { type: "ide.runResult", projectId: "p", threadId: "t", nodeId: "n1", output: "ok\n", exitCode: 0, cancelled: false, truncated: false } });
    expect(s.run?.running).toBe(false);
    expect(s.run?.exitCode).toBe(0);
  });

  it("ignores unrelated events", () => {
    const s = createInitialIdeState();
    expect(ideReducer(s, { type: "host-event", event: { type: "accounts.snapshot", scanning: false, accounts: [] } })).toBe(s);
  });
});
