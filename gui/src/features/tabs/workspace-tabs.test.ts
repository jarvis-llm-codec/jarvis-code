import { describe, expect, it } from "vitest";
import {
  createInitialTabGroup,
  orderedTabs,
  pickNextActiveTab,
  workspaceTabsReducer,
  type WorkspaceTab,
  type WorkspaceTabGroup,
} from "./workspace-tabs";

function open(state: WorkspaceTabGroup, id: string, extra: Partial<WorkspaceTab> = {}): WorkspaceTabGroup {
  return workspaceTabsReducer(state, {
    type: "open",
    tab: { id, entityId: id, contentType: extra.contentType ?? "agent", label: id, ...extra },
  });
}

describe("workspaceTabsReducer", () => {
  it("opens and activates tabs, preserving order", () => {
    let s = createInitialTabGroup();
    s = open(s, "a");
    s = open(s, "b");
    s = open(s, "c");
    expect(orderedTabs(s).map((t) => t.id)).toEqual(["a", "b", "c"]);
    expect(s.activeTabId).toBe("c");
  });

  it("MRU close-focus: closing the active tab returns to the previously-viewed tab, not the neighbor", () => {
    let s = createInitialTabGroup();
    s = open(s, "a");
    s = open(s, "b");
    s = open(s, "c");
    // visit order so far: a, b, c. Go back to a, then to c.
    s = workspaceTabsReducer(s, { type: "activate", tabId: "a" });
    s = workspaceTabsReducer(s, { type: "activate", tabId: "c" });
    // MRU tail: a, c. Closing c should pop back to a (not neighbor b).
    s = workspaceTabsReducer(s, { type: "close", tabId: "c" });
    expect(s.activeTabId).toBe("a");
  });

  it("falls back to neighbor when no prior tab was visited", () => {
    // pickNextActiveTab with empty MRU picks the right neighbor.
    expect(pickNextActiveTab(["a", "b", "c"], [], "b")).toBe("c");
    expect(pickNextActiveTab(["a", "b", "c"], undefined, "c")).toBe("b");
  });

  it("preview tab is replaced by the next compatible preview", () => {
    let s = createInitialTabGroup();
    s = open(s, "f1", { contentType: "editor", isPreview: true });
    s = open(s, "f2", { contentType: "editor", isPreview: true });
    // Only one editor preview survives.
    expect(orderedTabs(s).map((t) => t.id)).toEqual(["f2"]);
  });

  it("activating a preview tab promotes it to permanent", () => {
    let s = createInitialTabGroup();
    s = open(s, "f1", { contentType: "editor", isPreview: true });
    s = workspaceTabsReducer(s, { type: "activate", tabId: "f1" });
    expect(s.tabs.f1.isPreview).toBe(false);
    // A later preview no longer replaces it.
    s = open(s, "f2", { contentType: "editor", isPreview: true });
    expect(orderedTabs(s).map((t) => t.id)).toEqual(["f1", "f2"]);
  });

  it("pinned tabs sort ahead of unpinned", () => {
    let s = createInitialTabGroup();
    s = open(s, "a");
    s = open(s, "b", { isPinned: true });
    s = open(s, "c");
    expect(orderedTabs(s).map((t) => t.id)).toEqual(["b", "a", "c"]);
  });

  it("reorder dedups and drops unknown ids", () => {
    let s = createInitialTabGroup();
    s = open(s, "a");
    s = open(s, "b");
    s = workspaceTabsReducer(s, { type: "reorder", tabOrder: ["b", "a", "a", "ghost"] });
    expect(orderedTabs(s).map((t) => t.id)).toEqual(["b", "a"]);
  });

  it("opening an existing id just activates it (no duplicate)", () => {
    let s = createInitialTabGroup();
    s = open(s, "a");
    s = open(s, "b");
    s = open(s, "a");
    expect(orderedTabs(s).map((t) => t.id)).toEqual(["a", "b"]);
    expect(s.activeTabId).toBe("a");
  });

  it("pin/unpin moves a tab to the pinned front and back", () => {
    let s = createInitialTabGroup();
    s = open(s, "a");
    s = open(s, "b");
    s = open(s, "c");
    s = workspaceTabsReducer(s, { type: "pin", tabId: "c" });
    expect(orderedTabs(s).map((t) => t.id)).toEqual(["c", "a", "b"]);
    s = workspaceTabsReducer(s, { type: "unpin", tabId: "c" });
    // Unpin does not restore the pre-pin index — the tab keeps its current spot.
    expect(orderedTabs(s).map((t) => t.id)).toEqual(["c", "a", "b"]);
    expect(s.tabs.c.isPinned).toBe(false);
  });

  it("closeOthers keeps the target + pinned tabs", () => {
    let s = createInitialTabGroup();
    s = open(s, "a");
    s = open(s, "b", { isPinned: true });
    s = open(s, "c");
    s = workspaceTabsReducer(s, { type: "closeOthers", tabId: "c" });
    // b is pinned (kept), c is the target (kept), a is closed.
    expect(orderedTabs(s).map((t) => t.id).sort()).toEqual(["b", "c"]);
    expect(s.activeTabId).toBe("c");
  });

  it("closeToRight closes unpinned tabs after the target", () => {
    let s = createInitialTabGroup();
    s = open(s, "a");
    s = open(s, "b");
    s = open(s, "c");
    s = open(s, "d");
    s = workspaceTabsReducer(s, { type: "closeToRight", tabId: "b" });
    expect(orderedTabs(s).map((t) => t.id)).toEqual(["a", "b"]);
  });

  it("toggleViewMode flips an agent tab between chat and raw", () => {
    let s = createInitialTabGroup();
    s = open(s, "a", { contentType: "agent", viewMode: "chat" });
    s = workspaceTabsReducer(s, { type: "toggleViewMode", tabId: "a" });
    expect(s.tabs.a.viewMode).toBe("raw");
    s = workspaceTabsReducer(s, { type: "toggleViewMode", tabId: "a" });
    expect(s.tabs.a.viewMode).toBe("chat");
    s = workspaceTabsReducer(s, { type: "setViewMode", tabId: "a", viewMode: "raw" });
    expect(s.tabs.a.viewMode).toBe("raw");
  });

  it("viewMode is a no-op on non-agent tabs", () => {
    let s = createInitialTabGroup();
    s = open(s, "f", { contentType: "editor" });
    const before = s;
    s = workspaceTabsReducer(s, { type: "toggleViewMode", tabId: "f" });
    expect(s).toBe(before);
  });
});
