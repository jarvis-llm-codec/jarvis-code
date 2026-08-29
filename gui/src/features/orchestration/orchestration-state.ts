import type { HostEvent, WorktreeSummary } from "../../contracts/host-contract";

export type OrchestrationStatus = "idle" | "loading" | "ready" | "error";

export interface OrchestrationScope {
  projectId: string;
  threadId: string;
}

export interface OrchestrationSnapshot {
  projectId: string;
  threadId: string;
  generatedAt: number;
  worktrees: WorktreeSummary[];
}

export interface OrchestrationState {
  status: OrchestrationStatus;
  selectedScope: OrchestrationScope | null;
  pendingScope: OrchestrationScope | null;
  snapshot: OrchestrationSnapshot | null;
  error: string | null;
}

export type OrchestrationAction =
  | ({ type: "selectionChanged" } & Partial<OrchestrationScope>)
  | ({ type: "refreshRequested" } & OrchestrationScope)
  | { type: "snapshotReceived"; event: Extract<HostEvent, { type: "orchestration.snapshot" }> }
  | ({ type: "errorReceived"; message: string } & Partial<OrchestrationScope>);

export function createInitialOrchestrationState(): OrchestrationState {
  return {
    status: "idle",
    selectedScope: null,
    pendingScope: null,
    snapshot: null,
    error: null,
  };
}

function scopesEqual(a: OrchestrationScope | null, b: Partial<OrchestrationScope> | null): boolean {
  return Boolean(a && b && a.projectId === b.projectId && a.threadId === b.threadId);
}

export function orchestrationReducer(state: OrchestrationState, action: OrchestrationAction): OrchestrationState {
  switch (action.type) {
    case "selectionChanged": {
      if (!action.projectId || !action.threadId) return createInitialOrchestrationState();
      const selectedScope = { projectId: action.projectId, threadId: action.threadId };
      if (scopesEqual(state.selectedScope, selectedScope)) return state;
      return { ...createInitialOrchestrationState(), selectedScope };
    }
    case "refreshRequested": {
      const scope = { projectId: action.projectId, threadId: action.threadId };
      return { ...state, status: "loading", selectedScope: scope, pendingScope: scope, error: null };
    }
    case "snapshotReceived": {
      const scope = { projectId: action.event.projectId, threadId: action.event.threadId };
      if (!scopesEqual(state.pendingScope ?? state.selectedScope, scope)) return state;
      return {
        status: "ready",
        selectedScope: scope,
        pendingScope: null,
        error: null,
        snapshot: {
          projectId: action.event.projectId,
          threadId: action.event.threadId,
          generatedAt: action.event.generatedAt,
          worktrees: action.event.worktrees,
        },
      };
    }
    case "errorReceived": {
      if (!scopesEqual(state.pendingScope ?? state.selectedScope, action)) return state;
      return { ...state, status: "error", pendingScope: null, error: action.message };
    }
  }
}
