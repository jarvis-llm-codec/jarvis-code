import { describe, expect, it } from "vitest";

import { createInitialMemoryState, memoryReducer } from "./memory-state";
import type { MemorySnapshot } from "../../contracts/host-contract";

describe("memoryReducer", () => {
  it("flags loading on refresh, then clears it from a snapshot", () => {
    let state = createInitialMemoryState();
    state = memoryReducer(state, { type: "refresh-requested" });
    expect(state.loading).toBe(true);

    const snap: MemorySnapshot & { type: "memory.snapshot"; projectId: string } = {
      type: "memory.snapshot",
      projectId: "p1",
      loading: false,
      present: true,
      projectName: "demo",
      updatedAt: 123,
      path: "~/x/JARVIS.md",
      warnings: [],
      sections: [{ field: "NOW", title: "NOW — Current Active Task", body: "- working" }],
    };
    state = memoryReducer(state, { type: "host-event", event: snap });
    expect(state.loading).toBe(false);
    expect(state.present).toBe(true);
    expect(state.projectName).toBe("demo");
    expect(state.sections).toHaveLength(1);
    expect(state.sections[0].field).toBe("NOW");
  });

  it("tracks a saving section and clears it when the next snapshot arrives", () => {
    let state = createInitialMemoryState();
    state = memoryReducer(state, { type: "save-requested", field: "MAP" });
    expect(state.saving).toEqual(["MAP"]);
    // duplicate save-requested is a no-op
    state = memoryReducer(state, { type: "save-requested", field: "MAP" });
    expect(state.saving).toEqual(["MAP"]);

    const snap: MemorySnapshot & { type: "memory.snapshot"; projectId: string } = {
      type: "memory.snapshot",
      projectId: "p1",
      loading: false,
      present: true,
      sections: [{ field: "MAP", title: "MAP", body: "- updated" }],
    };
    state = memoryReducer(state, { type: "host-event", event: snap });
    expect(state.saving).toEqual([]);
  });

  it("stores a recall result and clears the recalling flag", () => {
    let state = createInitialMemoryState();
    state = memoryReducer(state, { type: "recall-requested" });
    expect(state.recalling).toBe(true);

    state = memoryReducer(state, {
      type: "host-event",
      event: {
        type: "memory.recall.result",
        projectId: "p1",
        result: { query: "auth", text: "found it", fragments: [], confidence: "HIGH" },
      },
    });
    expect(state.recalling).toBe(false);
    expect(state.recall?.confidence).toBe("HIGH");
    expect(state.recall?.query).toBe("auth");
  });

  it("ignores unrelated host events", () => {
    const state = createInitialMemoryState();
    const next = memoryReducer(state, {
      type: "host-event",
      event: { type: "accounts.snapshot", scanning: false, accounts: [] },
    });
    expect(next).toBe(state);
  });
});
