import type {
  HostEvent,
  IdeDocument,
  IdeFileNode,
  IdeTreeSnapshot,
  RuntimeBashResult,
} from "../../contracts/host-contract";

export interface IdeRunOutput {
  nodeId: string;
  output: string;
  exitCode: number | null;
  cancelled: boolean;
  truncated: boolean;
  running: boolean;
}

export interface IdeState {
  treeLoading: boolean;
  roots: IdeFileNode[];
  /** Opened documents by id (JetBrains-style tabbed editors). */
  documents: Record<string, IdeDocument>;
  /** Doc ids with an ide.open in flight. */
  opening: string[];
  /** Doc ids with an ide.save in flight. */
  saving: string[];
  /** Most recent run output, keyed by the run node id. */
  run: IdeRunOutput | null;
}

export function createInitialIdeState(): IdeState {
  return { treeLoading: false, roots: [], documents: {}, opening: [], saving: [], run: null };
}

export type IdeAction =
  | { type: "tree-refresh-requested" }
  | { type: "open-requested"; nodeId: string }
  | { type: "save-requested"; documentId: string }
  | { type: "run-requested"; nodeId: string }
  | { type: "close-document"; documentId: string }
  | { type: "host-event"; event: HostEvent };

export function ideReducer(state: IdeState, action: IdeAction): IdeState {
  switch (action.type) {
    case "tree-refresh-requested":
      return { ...state, treeLoading: true };
    case "open-requested":
      return state.opening.includes(action.nodeId)
        ? state
        : { ...state, opening: [...state.opening, action.nodeId] };
    case "save-requested":
      return state.saving.includes(action.documentId)
        ? state
        : { ...state, saving: [...state.saving, action.documentId] };
    case "run-requested":
      return { ...state, run: { nodeId: action.nodeId, output: "", exitCode: null, cancelled: false, truncated: false, running: true } };
    case "close-document": {
      if (!state.documents[action.documentId]) return state;
      const documents = { ...state.documents };
      delete documents[action.documentId];
      return { ...state, documents };
    }
    case "host-event": {
      const event = action.event;
      if (event.type === "ide.tree") {
        const snap = event as IdeTreeSnapshot & { type: "ide.tree"; projectId: string };
        return { ...state, treeLoading: snap.loading, roots: snap.roots };
      }
      if (event.type === "ide.document") {
        const doc = event as IdeDocument & { type: "ide.document"; projectId: string };
        const document: IdeDocument = {
          id: doc.id, name: doc.name, language: doc.language, text: doc.text,
          truncated: doc.truncated, readonly: doc.readonly, byteSize: doc.byteSize,
        };
        return {
          ...state,
          documents: { ...state.documents, [doc.id]: document },
          opening: state.opening.filter((id) => id !== doc.id),
          saving: state.saving.filter((id) => id !== doc.id),
        };
      }
      if (event.type === "ide.runResult") {
        const r = event as RuntimeBashResult & { type: "ide.runResult"; nodeId: string };
        return {
          ...state,
          run: { nodeId: r.nodeId, output: r.output, exitCode: r.exitCode, cancelled: r.cancelled, truncated: r.truncated, running: false },
        };
      }
      return state;
    }
    default:
      return state;
  }
}
