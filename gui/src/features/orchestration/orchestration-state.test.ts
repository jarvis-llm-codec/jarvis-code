import { describe, expect, it } from "vitest";
import type { HostEvent } from "../../contracts/host-contract";
import { createInitialOrchestrationState, orchestrationReducer } from "./orchestration-state";

const selectedScope = { projectId: "project-1", threadId: "thread-1" };

const snapshot: Extract<HostEvent, { type: "orchestration.snapshot" }> = {
  type: "orchestration.snapshot",
  projectId: "project-1",
  threadId: "thread-1",
  generatedAt: 1_720_000_000_000,
  worktrees: [{
    id: "wt-main",
    path: "/repo",
    displayName: "repo",
    head: "0123456789abcdef0123456789abcdef01234567",
    branch: "main",
    isDetached: false,
    isBare: false,
    isCurrentProject: true,
    runtimeOwnership: "selected",
    runtimeThreadId: "thread-1",
    lockedReason: null,
    prunableReason: null,
  }],
};

describe("orchestration reducer", () => {
  it("tracks a selected scope refresh and accepts only matching snapshots", () => {
    const loading = orchestrationReducer(createInitialOrchestrationState(), {
      type: "refreshRequested",
      ...selectedScope,
    });
    expect(loading.status).toBe("loading");
    expect(loading.pendingScope).toEqual(selectedScope);

    const stale = orchestrationReducer(loading, {
      type: "snapshotReceived",
      event: { ...snapshot, threadId: "thread-other" },
    });
    expect(stale.status).toBe("loading");
    expect(stale.snapshot).toBeNull();

    const ready = orchestrationReducer(stale, { type: "snapshotReceived", event: snapshot });
    expect(ready.status).toBe("ready");
    expect(ready.snapshot?.worktrees[0].runtimeOwnership).toBe("selected");
    expect(ready.pendingScope).toBeNull();
  });

  it("clears incompatible state when project or thread selection changes", () => {
    const ready = orchestrationReducer(
      orchestrationReducer(createInitialOrchestrationState(), { type: "refreshRequested", ...selectedScope }),
      { type: "snapshotReceived", event: snapshot },
    );

    const cleared = orchestrationReducer(ready, {
      type: "selectionChanged",
      projectId: "project-1",
      threadId: "thread-2",
    });

    expect(cleared.status).toBe("idle");
    expect(cleared.snapshot).toBeNull();
  });

  it("records scoped host errors only for the pending selected refresh", () => {
    const loading = orchestrationReducer(createInitialOrchestrationState(), {
      type: "refreshRequested",
      ...selectedScope,
    });
    const ignored = orchestrationReducer(loading, {
      type: "errorReceived",
      projectId: "project-2",
      threadId: "thread-1",
      message: "Wrong project",
    });
    expect(ignored.status).toBe("loading");

    const errored = orchestrationReducer(ignored, {
      type: "errorReceived",
      ...selectedScope,
      message: "Repository unavailable",
    });
    expect(errored.status).toBe("error");
    expect(errored.error).toBe("Repository unavailable");
  });
});
