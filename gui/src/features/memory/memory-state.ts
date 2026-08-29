import type {
  HostEvent,
  MemoryRecallResult,
  MemorySection,
  MemorySectionField,
  MemorySnapshot,
} from "../../contracts/host-contract";

export interface MemoryState {
  /** Host is (re)reading JARVIS.md. */
  loading: boolean;
  /** Host resolved a JARVIS.md for the active project. */
  present: boolean;
  projectName: string | null;
  updatedAt: number | null;
  sections: MemorySection[];
  path: string | null;
  warnings: string[];
  /** Section fields with an updateSection command in flight. */
  saving: MemorySectionField[];
  /** Recall is in flight. */
  recalling: boolean;
  /** Most recent recall result for the active project, if any. */
  recall: MemoryRecallResult | null;
}

export function createInitialMemoryState(): MemoryState {
  return {
    loading: false,
    present: false,
    projectName: null,
    updatedAt: null,
    sections: [],
    path: null,
    warnings: [],
    saving: [],
    recalling: false,
    recall: null,
  };
}

export type MemoryAction =
  | { type: "refresh-requested" }
  | { type: "save-requested"; field: MemorySectionField }
  | { type: "recall-requested" }
  | { type: "host-event"; event: HostEvent };

export function memoryReducer(state: MemoryState, action: MemoryAction): MemoryState {
  switch (action.type) {
    case "refresh-requested":
      return { ...state, loading: true };
    case "save-requested":
      if (state.saving.includes(action.field)) return state;
      return { ...state, saving: [...state.saving, action.field] };
    case "recall-requested":
      return { ...state, recalling: true };
    case "host-event": {
      const event = action.event;
      if (event.type === "memory.snapshot") {
        const snap = event as MemorySnapshot & { type: "memory.snapshot"; projectId: string };
        return {
          ...state,
          loading: snap.loading,
          present: snap.present,
          projectName: snap.projectName ?? null,
          updatedAt: snap.updatedAt ?? null,
          sections: snap.sections,
          path: snap.path ?? null,
          warnings: snap.warnings ?? [],
          // Any section now reflected in the snapshot is no longer "saving".
          saving: [],
        };
      }
      if (event.type === "memory.recall.result") {
        return { ...state, recalling: false, recall: event.result };
      }
      return state;
    }
    default:
      return state;
  }
}
