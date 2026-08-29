import { describe, expect, it } from "vitest";

import { browserReducer, createInitialBrowserState, type BrowserState } from "./browser-state";
import type { BrowserPage } from "../../contracts/host-contract";

const page = (over: Partial<BrowserPage> = {}): BrowserPage => ({
  tabId: "b1",
  url: "https://example.com/",
  title: "Example",
  loading: false,
  canGoBack: false,
  canGoForward: false,
  ...over,
});

describe("browserReducer", () => {
  it("records an optimistic opening marker", () => {
    const s = browserReducer(createInitialBrowserState(), { type: "open-requested", url: "https://example.com/" });
    expect(s.opening).toEqual(["https://example.com/"]);
  });

  it("does not duplicate the same opening url", () => {
    let s = browserReducer(createInitialBrowserState(), { type: "open-requested", url: "u" });
    s = browserReducer(s, { type: "open-requested", url: "u" });
    expect(s.opening).toEqual(["u"]);
  });

  it("stores a page and clears the matching opening marker", () => {
    let s: BrowserState = { pages: {}, opening: ["https://example.com/"] };
    s = browserReducer(s, { type: "page", page: page() });
    expect(s.pages.b1.title).toBe("Example");
    expect(s.opening).toEqual([]);
  });

  it("updates an existing page in place", () => {
    let s = browserReducer(createInitialBrowserState(), { type: "page", page: page({ loading: true }) });
    s = browserReducer(s, { type: "page", page: page({ loading: false, title: "Done", canGoBack: true }) });
    expect(s.pages.b1.loading).toBe(false);
    expect(s.pages.b1.title).toBe("Done");
    expect(s.pages.b1.canGoBack).toBe(true);
  });

  it("removes a page on close", () => {
    let s = browserReducer(createInitialBrowserState(), { type: "page", page: page() });
    s = browserReducer(s, { type: "closed", tabId: "b1" });
    expect(s.pages.b1).toBeUndefined();
  });
});
