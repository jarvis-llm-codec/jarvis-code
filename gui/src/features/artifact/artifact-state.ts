import type { ArtifactPreview, ArtifactProvenance, ArtifactSummary, HostEvent } from "../../contracts/host-contract";

const MAX_PROVENANCE_HISTORY = 50;
export type ArtifactHistoryEntry = ArtifactProvenance & { available: boolean };

export type ArtifactStatus = "idle" | "loading" | "ready" | "error";
export type ArtifactPreviewStatus = "idle" | "loading" | "ready" | "error";

export interface ArtifactState {
  status: ArtifactStatus;
  projectId: string | null;
  generatedAt: number | null;
  artifacts: ArtifactSummary[];
  selectedArtifactId: string | null;
  previewStatus: ArtifactPreviewStatus;
  preview: ArtifactPreview | null;
  error: string | null;
  provenanceHistory?: ArtifactHistoryEntry[];
  provenanceThreadId?: string | null;
  provenanceRuntimeId?: string | null;
}

export type ArtifactAction =
  | { type: "refresh-requested"; projectId: string }
  | { type: "preview-requested"; artifactId: string }
  | { type: "select-artifact"; artifactId: string }
  | { type: "command-failed"; phase: "list" | "preview"; projectId: string; artifactId?: string; message: string }
  | { type: "host-event"; event: HostEvent };

export function createInitialArtifactState(): ArtifactState {
  return {
    status: "idle",
    projectId: null,
    generatedAt: null,
    artifacts: [],
    selectedArtifactId: null,
    previewStatus: "idle",
    preview: null,
    error: null,
    provenanceHistory: [],
    provenanceThreadId: null,
    provenanceRuntimeId: null,
  };
}

export function artifactReducer(state: ArtifactState, action: ArtifactAction): ArtifactState {
  switch (action.type) {
    case "refresh-requested":
      return { ...state, status: "loading", projectId: action.projectId, error: null };
    case "preview-requested":
      if (action.artifactId !== state.selectedArtifactId) return state;
      return { ...state, previewStatus: "loading", preview: null, error: null };
    case "select-artifact":
      if (!state.artifacts.some((artifact) => artifact.id === action.artifactId)) return state;
      return {
        ...state,
        selectedArtifactId: action.artifactId,
        previewStatus: "idle",
        preview: null,
        error: null,
      };
    case "command-failed":
      if (action.projectId !== state.projectId ||
          (action.artifactId !== undefined && action.artifactId !== state.selectedArtifactId)) {
        return state;
      }
      return action.phase === "list"
        ? { ...state, status: "error", error: action.message }
        : { ...state, previewStatus: "error", preview: null, error: action.message };
    case "host-event": {
      const { event } = action;
      if (event.type === "workspace.snapshot") {
        if (event.selectedProjectId === state.projectId) return state;
        return { ...createInitialArtifactState(), projectId: event.selectedProjectId };
      }
      if (event.type === "artifact.snapshot") {
        if (state.projectId !== null && event.projectId !== state.projectId) return state;
        const ids = new Set(event.artifacts.map((artifact) => artifact.id));
        const selectedArtifactId = state.selectedArtifactId && ids.has(state.selectedArtifactId)
          ? state.selectedArtifactId
          : event.artifacts[0]?.id ?? null;
        const retainPreview = state.preview?.artifactId === selectedArtifactId;
        return {
          ...state,
          status: "ready",
          projectId: event.projectId,
          generatedAt: event.generatedAt,
          artifacts: event.artifacts,
          selectedArtifactId,
          previewStatus: retainPreview ? state.previewStatus : "idle",
          preview: retainPreview ? state.preview : null,
          error: null,
        };
      }
      if (event.type === "artifact.provenance") {
        if (event.projectId !== state.projectId ||
            (state.provenanceThreadId != null && event.threadId !== state.provenanceThreadId) ||
            (state.provenanceRuntimeId != null && event.runtimeId !== state.provenanceRuntimeId)) {
          return state;
        }
        const available = state.artifacts.some((artifact) => artifact.id === event.artifactId);
        const entry = { ...event, available };
        return {
          ...state,
          provenanceHistory: [entry, ...(state.provenanceHistory ?? []).filter((item) => item.artifactId !== event.artifactId)].slice(0, MAX_PROVENANCE_HISTORY),
          provenanceThreadId: event.threadId,
          provenanceRuntimeId: event.runtimeId,
        };
      }
      if (event.type !== "artifact.preview" || event.projectId !== state.projectId ||
          event.artifactId !== state.selectedArtifactId) {
        return state;
      }
      return {
        ...state,
        previewStatus: "ready",
        preview: {
          artifactId: event.artifactId,
          kind: event.kind,
          mimeType: event.mimeType,
          byteSize: event.byteSize,
          truncated: event.truncated,
          ...(event.text === undefined ? {} : { text: event.text }),
          ...(event.dataUrl === undefined ? {} : { dataUrl: event.dataUrl }),
        },
        error: null,
      };
    }
  }
}
