import type { BrowserPage } from "../../contracts/host-contract";

/**
 * Renderer-local browser state. The native host owns the sandboxed WKWebViews;
 * this reducer only mirrors their reported state (browser.page) plus optimistic
 * "opening" markers so the chrome can show a loading state before the first
 * page event arrives. The renderer never holds a web engine (BAN-002).
 */
export interface BrowserState {
  /** Reported pages keyed by opaque native tab id. */
  pages: Record<string, BrowserPage>;
  /** URLs we asked the host to open but that have no page event yet. */
  opening: string[];
}

export function createInitialBrowserState(): BrowserState {
  return { pages: {}, opening: [] };
}

export type BrowserAction =
  | { type: "open-requested"; url: string }
  | { type: "page"; page: BrowserPage }
  | { type: "closed"; tabId: string };

export function browserReducer(state: BrowserState, action: BrowserAction): BrowserState {
  switch (action.type) {
    case "open-requested":
      if (state.opening.includes(action.url)) return state;
      return { ...state, opening: [...state.opening, action.url] };
    case "page": {
      const pages = { ...state.pages, [action.page.tabId]: action.page };
      // Once a page reports a url, drop any matching optimistic opening marker.
      const opening = state.opening.filter((u) => u !== action.page.url);
      return { pages, opening };
    }
    case "closed": {
      if (!state.pages[action.tabId]) return state;
      const pages = { ...state.pages };
      delete pages[action.tabId];
      return { ...state, pages };
    }
    default:
      return state;
  }
}
