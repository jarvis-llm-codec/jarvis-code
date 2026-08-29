import { describe, expect, it } from "vitest";
import type { ReviewFile } from "../../contracts/host-contract";
import { buildSplitRows, createInitialReviewState, reviewReducer } from "./review-state";

const file: ReviewFile = {
  id: "fingerprint-1",
  path: "src/App.tsx",
  status: "modified",
  additions: 1,
  deletions: 1,
  binary: false,
  truncated: false,
  hunks: [{
    header: "@@ -1,2 +1,2 @@",
    oldStart: 1,
    oldLines: 2,
    newStart: 1,
    newLines: 2,
    lines: [
      { kind: "deletion", oldLine: 1, newLine: null, content: "const oldValue = 1;" },
      { kind: "addition", oldLine: null, newLine: 1, content: "const newValue = 1;" },
      { kind: "context", oldLine: 2, newLine: 2, content: "export default value;" },
    ],
  }],
};

const snapshot = {
  type: "review.snapshot" as const,
  projectId: "project-alpha",
  generatedAt: 1_720_000_000_000,
  files: [file],
};

describe("reviewReducer", () => {
  it("loads an authoritative project snapshot and selects its first file", () => {
    let state = createInitialReviewState();
    state = reviewReducer(state, { type: "refresh-requested", projectId: snapshot.projectId });
    expect(state.status).toBe("loading");

    state = reviewReducer(state, { type: "host-event", event: snapshot });
    expect(state.status).toBe("ready");
    expect(state.files).toEqual([file]);
    expect(state.selectedFileId).toBe(file.id);
  });

  it("marks an unchanged fingerprint reviewed without mutating the file model", () => {
    let state = reviewReducer(createInitialReviewState(), { type: "host-event", event: snapshot });
    state = reviewReducer(state, { type: "accept-file", fileId: file.id });
    expect(state.acceptedFileIds).toEqual([file.id]);
    expect(state.files[0]).toEqual(file);

    state = reviewReducer(state, { type: "host-event", event: snapshot });
    expect(state.acceptedFileIds).toEqual([file.id]);
  });

  it("invalidates review acceptance when the native fingerprint changes", () => {
    let state = reviewReducer(createInitialReviewState(), { type: "host-event", event: snapshot });
    state = reviewReducer(state, { type: "accept-file", fileId: file.id });
    state = reviewReducer(state, {
      type: "host-event",
      event: { ...snapshot, files: [{ ...file, id: "fingerprint-2", additions: 2 }] },
    });

    expect(state.acceptedFileIds).toEqual([]);
    expect(state.selectedFileId).toBe("fingerprint-2");
  });

  it("clears review data when native workspace selection changes", () => {
    let state = reviewReducer(createInitialReviewState(), { type: "host-event", event: snapshot });
    state = reviewReducer(state, {
      type: "host-event",
      event: {
        type: "workspace.snapshot",
        projects: [],
        threads: [],
        selectedProjectId: "project-beta",
        selectedThreadId: null,
      },
    });

    expect(state.projectId).toBe("project-beta");
    expect(state.files).toEqual([]);
    expect(state.selectedFileId).toBeNull();

    state = reviewReducer(state, { type: "host-event", event: snapshot });
    expect(state.projectId).toBe("project-beta");
    expect(state.files).toEqual([]);
  });
});

describe("buildSplitRows", () => {
  it("pairs adjacent deletion and addition blocks and preserves context", () => {
    expect(buildSplitRows(file.hunks[0].lines)).toEqual([
      {
        old: { kind: "deletion", line: 1, content: "const oldValue = 1;" },
        next: { kind: "addition", line: 1, content: "const newValue = 1;" },
      },
      {
        old: { kind: "context", line: 2, content: "export default value;" },
        next: { kind: "context", line: 2, content: "export default value;" },
      },
    ]);
  });
});
