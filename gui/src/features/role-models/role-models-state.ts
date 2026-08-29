import type {
  AgentRole,
  HostEvent,
  RoleModelSlot,
  RoleModelsSnapshot,
  RuntimeModel,
} from "../../contracts/host-contract";

export interface RoleModelsState {
  loading: boolean;
  slots: RoleModelSlot[];
  availableModels: RuntimeModel[];
  /** Roles with a setModel command in flight. */
  applying: AgentRole[];
}

export function createInitialRoleModelsState(): RoleModelsState {
  return { loading: false, slots: [], availableModels: [], applying: [] };
}

export type RoleModelsAction =
  | { type: "refresh-requested" }
  | { type: "set-requested"; role: AgentRole }
  | { type: "host-event"; event: HostEvent };

export function roleModelsReducer(state: RoleModelsState, action: RoleModelsAction): RoleModelsState {
  switch (action.type) {
    case "refresh-requested":
      return { ...state, loading: true };
    case "set-requested":
      if (state.applying.includes(action.role)) return state;
      return { ...state, applying: [...state.applying, action.role] };
    case "host-event": {
      if (action.event.type !== "runtime.roleModels.snapshot") return state;
      const snap = action.event as RoleModelsSnapshot & { type: "runtime.roleModels.snapshot" };
      return {
        loading: false,
        slots: snap.slots,
        availableModels: snap.availableModels,
        // A fresh snapshot means every pending change has landed.
        applying: [],
      };
    }
    default:
      return state;
  }
}
