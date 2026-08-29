/*
 * Workspace tab model — a faithful minimal port of Orca's unified-tab mechanism
 * (src/shared/tab-types.ts + store/slices/tab-group-state.ts), collapsed to a
 * single runtime. This is renderer-LOCAL presentation state: it is NOT a host
 * contract. The agent tab maps to Orca's terminal tab carrying viewMode
 * chat|raw (the raw runtime view and the chat view are the SAME tab).
 *
 * M1 scope: model + MRU helpers + open/close/activate/reorder on ONE group.
 * Deferred (Orca advanced): split layout, drag-to-split, simulator, multi-host.
 */

export type TabContentType = "agent" | "editor" | "view" | "browser";
export type TabViewMode = "chat" | "raw";

export interface WorkspaceTab {
  id: string;
  /** Backing content id — thread id for agent, file path for editor, view key for view. */
  entityId: string;
  contentType: TabContentType;
  label: string;
  /** Only meaningful for an `agent` tab: raw runtime view vs chat overlay (same tab). */
  viewMode?: TabViewMode;
  /** Single-click preview tab, replaced by the next preview of a compatible kind. */
  isPreview?: boolean;
  /** Pinned tabs sort ahead of unpinned and survive "close others". */
  isPinned?: boolean;
  sortOrder: number;
  createdAt: number;
  lastFocusedAt?: number;
}

/** One split pane. M1 keeps a single group; groupId can be added later for splits. */
export interface WorkspaceTabGroup {
  tabs: Record<string, WorkspaceTab>;
  activeTabId: string | null;
  /** Authoritative visual order of tab ids. */
  tabOrder: string[];
  /** Per-group MRU stack, oldest -> newest (tail = most recent). */
  recentTabIds: string[];
}

export function createInitialTabGroup(): WorkspaceTabGroup {
  return { tabs: {}, activeTabId: null, tabOrder: [], recentTabIds: [] };
}

/* -- MRU helpers: ported verbatim from Orca tab-group-state.ts -------------- */

export function pickNeighbor(tabOrder: string[], closingTabId: string): string | null {
  const idx = tabOrder.indexOf(closingTabId);
  if (idx === -1) return null;
  if (idx + 1 < tabOrder.length) return tabOrder[idx + 1];
  if (idx - 1 >= 0) return tabOrder[idx - 1];
  return null;
}

export function sanitizeRecentTabIds(recent: string[] | undefined, tabOrder: string[]): string[] {
  if (!recent || recent.length === 0) return [];
  const valid = new Set(tabOrder);
  const seen = new Set<string>();
  const result: string[] = [];
  // Walk right-to-left keeping only the latest occurrence, unshifting to
  // rebuild oldest -> newest order without relying on Array.toReversed (ES2023).
  for (let i = recent.length - 1; i >= 0; i--) {
    const id = recent[i];
    if (!valid.has(id) || seen.has(id)) continue;
    seen.add(id);
    result.unshift(id);
  }
  return result;
}

export function pushRecentTabId(recent: string[] | undefined, tabId: string): string[] {
  const base = recent ?? [];
  if (base.length > 0 && base.at(-1) === tabId) return base;
  const filtered = base.filter((id) => id !== tabId);
  filtered.push(tabId);
  return filtered;
}

export function pickNextActiveTab(
  tabOrder: string[],
  recentTabIds: string[] | undefined,
  closingTabId: string,
): string | null {
  const sanitized = sanitizeRecentTabIds(recentTabIds, tabOrder);
  for (let i = sanitized.length - 1; i >= 0; i--) {
    if (sanitized[i] !== closingTabId) return sanitized[i];
  }
  return pickNeighbor(tabOrder, closingTabId);
}

/* -- Ordering: pinned tabs sort ahead of unpinned, order otherwise preserved -- */

export function partitionPinnedTabOrder(tabOrder: string[], tabs: Record<string, WorkspaceTab>): string[] {
  const pinned: string[] = [];
  const rest: string[] = [];
  for (const id of tabOrder) {
    (tabs[id]?.isPinned ? pinned : rest).push(id);
  }
  return [...pinned, ...rest];
}

function applySortValues(group: WorkspaceTabGroup): void {
  group.tabOrder.forEach((id, index) => {
    const tab = group.tabs[id];
    if (tab) tab.sortOrder = index;
  });
}

/* -- Actions ---------------------------------------------------------------- */

export type WorkspaceTabAction =
  | { type: "open"; tab: Omit<WorkspaceTab, "sortOrder" | "createdAt">; activate?: boolean }
  | { type: "activate"; tabId: string; preservePreview?: boolean }
  | { type: "close"; tabId: string }
  | { type: "reorder"; tabOrder: string[] }
  | { type: "pin"; tabId: string }
  | { type: "unpin"; tabId: string }
  | { type: "closeOthers"; tabId: string }
  | { type: "closeToRight"; tabId: string }
  | { type: "setViewMode"; tabId: string; viewMode: TabViewMode }
  | { type: "toggleViewMode"; tabId: string };

/** Content types that can replace each other's preview slot. */
function canReplacePreview(a: TabContentType, b: TabContentType): boolean {
  return a === b;
}

export function workspaceTabsReducer(state: WorkspaceTabGroup, action: WorkspaceTabAction): WorkspaceTabGroup {
  switch (action.type) {
    case "open": {
      const next: WorkspaceTabGroup = {
        tabs: { ...state.tabs },
        activeTabId: state.activeTabId,
        tabOrder: [...state.tabOrder],
        recentTabIds: [...state.recentTabIds],
      };
      if (next.tabs[action.tab.id]) {
        return workspaceTabsReducer(next, { type: "activate", tabId: action.tab.id });
      }
      if (action.tab.isPreview) {
        const existingPreview = next.tabOrder.find(
          (id) => next.tabs[id]?.isPreview && canReplacePreview(next.tabs[id].contentType, action.tab.contentType),
        );
        if (existingPreview) {
          delete next.tabs[existingPreview];
          next.tabOrder = next.tabOrder.filter((id) => id !== existingPreview);
          next.recentTabIds = next.recentTabIds.filter((id) => id !== existingPreview);
        }
      }
      const tab: WorkspaceTab = { ...action.tab, sortOrder: next.tabOrder.length, createdAt: Date.now() };
      next.tabs[tab.id] = tab;
      next.tabOrder.push(tab.id);
      next.tabOrder = partitionPinnedTabOrder(next.tabOrder, next.tabs);
      applySortValues(next);
      if (action.activate !== false) {
        return workspaceTabsReducer(next, { type: "activate", tabId: tab.id, preservePreview: tab.isPreview });
      }
      return next;
    }
    case "activate": {
      const tab = state.tabs[action.tabId];
      if (!tab) return state;
      const tabs = { ...state.tabs };
      tabs[action.tabId] = {
        ...tab,
        lastFocusedAt: Date.now(),
        isPreview: action.preservePreview ? tab.isPreview : false,
      };
      return {
        tabs,
        activeTabId: action.tabId,
        tabOrder: state.tabOrder,
        recentTabIds: pushRecentTabId(state.recentTabIds, action.tabId),
      };
    }
    case "close": {
      if (!state.tabs[action.tabId]) return state;
      const tabs = { ...state.tabs };
      delete tabs[action.tabId];
      const tabOrder = state.tabOrder.filter((id) => id !== action.tabId);
      const recentTabIds = state.recentTabIds.filter((id) => id !== action.tabId);
      let activeTabId = state.activeTabId;
      if (state.activeTabId === action.tabId) {
        activeTabId = pickNextActiveTab(state.tabOrder, state.recentTabIds, action.tabId);
      }
      const next: WorkspaceTabGroup = { tabs, activeTabId, tabOrder, recentTabIds };
      applySortValues(next);
      return next;
    }
    case "reorder": {
      const seen = new Set<string>();
      const cleaned = action.tabOrder.filter((id) => Boolean(state.tabs[id]) && !seen.has(id) && (seen.add(id), true));
      const next: WorkspaceTabGroup = { ...state, tabOrder: partitionPinnedTabOrder(cleaned, state.tabs) };
      applySortValues(next);
      return next;
    }
    case "pin":
    case "unpin": {
      const tab = state.tabs[action.tabId];
      if (!tab) return state;
      const tabs = { ...state.tabs };
      tabs[action.tabId] = { ...tab, isPinned: action.type === "pin", isPreview: action.type === "pin" ? false : tab.isPreview };
      const next: WorkspaceTabGroup = { ...state, tabs, tabOrder: partitionPinnedTabOrder(state.tabOrder, tabs) };
      applySortValues(next);
      return next;
    }
    case "closeOthers": {
      let next = state;
      for (const id of [...state.tabOrder]) {
        if (id !== action.tabId && !state.tabs[id]?.isPinned) {
          next = workspaceTabsReducer(next, { type: "close", tabId: id });
        }
      }
      // Ensure the kept tab is active.
      if (next.tabs[action.tabId] && next.activeTabId !== action.tabId) {
        next = workspaceTabsReducer(next, { type: "activate", tabId: action.tabId });
      }
      return next;
    }
    case "closeToRight": {
      const idx = state.tabOrder.indexOf(action.tabId);
      if (idx === -1) return state;
      const toClose = state.tabOrder.slice(idx + 1).filter((id) => !state.tabs[id]?.isPinned);
      let next = state;
      for (const id of toClose) {
        next = workspaceTabsReducer(next, { type: "close", tabId: id });
      }
      return next;
    }
    case "setViewMode":
    case "toggleViewMode": {
      const tab = state.tabs[action.tabId];
      if (!tab || tab.contentType !== "agent") return state;
      const nextMode: TabViewMode =
        action.type === "setViewMode" ? action.viewMode : tab.viewMode === "raw" ? "chat" : "raw";
      if (tab.viewMode === nextMode) return state;
      const tabs = { ...state.tabs, [action.tabId]: { ...tab, viewMode: nextMode } };
      return { ...state, tabs };
    }
    default:
      return state;
  }
}

export function orderedTabs(group: WorkspaceTabGroup): WorkspaceTab[] {
  return group.tabOrder.map((id) => group.tabs[id]).filter((t): t is WorkspaceTab => Boolean(t));
}
