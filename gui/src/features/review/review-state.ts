import type { HostEvent, ReviewDiffLine, ReviewFile } from "../../contracts/host-contract";

export type ReviewStatus = "idle" | "loading" | "ready" | "error";
export type ReviewViewMode = "unified" | "split";

export interface ReviewState {
  status: ReviewStatus;
  projectId: string | null;
  generatedAt: number | null;
  files: ReviewFile[];
  selectedFileId: string | null;
  acceptedFileIds: string[];
  viewMode: ReviewViewMode;
  error: string | null;
}

export type ReviewAction =
  | { type: "refresh-requested"; projectId: string }
  | { type: "command-failed"; message: string }
  | { type: "select-file"; fileId: string }
  | { type: "accept-file"; fileId: string }
  | { type: "set-view-mode"; viewMode: ReviewViewMode }
  | { type: "host-event"; event: HostEvent };

export function createInitialReviewState(): ReviewState {
  return {
    status: "idle",
    projectId: null,
    generatedAt: null,
    files: [],
    selectedFileId: null,
    acceptedFileIds: [],
    viewMode: "unified",
    error: null,
  };
}

export function reviewReducer(state: ReviewState, action: ReviewAction): ReviewState {
  switch (action.type) {
    case "refresh-requested":
      return {
        ...state,
        status: "loading",
        projectId: action.projectId,
        error: null,
      };
    case "command-failed":
      return { ...state, status: "error", error: action.message };
    case "select-file":
      return state.files.some((file) => file.id === action.fileId)
        ? { ...state, selectedFileId: action.fileId }
        : state;
    case "accept-file":
      if (!state.files.some((file) => file.id === action.fileId) || state.acceptedFileIds.includes(action.fileId)) return state;
      return { ...state, acceptedFileIds: [...state.acceptedFileIds, action.fileId] };
    case "set-view-mode":
      return { ...state, viewMode: action.viewMode };
    case "host-event": {
      const { event } = action;
      if (event.type === "workspace.snapshot") {
        if (event.selectedProjectId === state.projectId) return state;
        return {
          ...createInitialReviewState(),
          projectId: event.selectedProjectId,
          viewMode: state.viewMode,
        };
      }
      if (event.type !== "review.snapshot") return state;
      if (state.projectId !== null && event.projectId !== state.projectId) return state;
      const currentIds = new Set(event.files.map((file) => file.id));
      const selectedFileId = state.selectedFileId && currentIds.has(state.selectedFileId)
        ? state.selectedFileId
        : event.files[0]?.id ?? null;
      return {
        ...state,
        status: "ready",
        projectId: event.projectId,
        generatedAt: event.generatedAt,
        files: event.files,
        selectedFileId,
        acceptedFileIds: state.acceptedFileIds.filter((id) => currentIds.has(id)),
        error: null,
      };
    }
  }
}

interface SplitCell {
  kind: ReviewDiffLine["kind"];
  line: number;
  content: string;
}

export interface SplitRow {
  old: SplitCell | null;
  next: SplitCell | null;
}

function oldCell(line: ReviewDiffLine): SplitCell | null {
  return line.oldLine === null ? null : { kind: line.kind, line: line.oldLine, content: line.content };
}

function nextCell(line: ReviewDiffLine): SplitCell | null {
  return line.newLine === null ? null : { kind: line.kind, line: line.newLine, content: line.content };
}

export function buildSplitRows(lines: ReviewDiffLine[]): SplitRow[] {
  const rows: SplitRow[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (line.kind === "context") {
      rows.push({ old: oldCell(line), next: nextCell(line) });
      index += 1;
      continue;
    }

    const deletions: ReviewDiffLine[] = [];
    const additions: ReviewDiffLine[] = [];
    while (index < lines.length && lines[index].kind === "deletion") deletions.push(lines[index++]);
    while (index < lines.length && lines[index].kind === "addition") additions.push(lines[index++]);
    const rowCount = Math.max(deletions.length, additions.length);
    for (let row = 0; row < rowCount; row += 1) {
      rows.push({
        old: deletions[row] ? oldCell(deletions[row]) : null,
        next: additions[row] ? nextCell(additions[row]) : null,
      });
    }

    if (rowCount === 0) {
      const addition = lines[index++];
      rows.push({ old: null, next: nextCell(addition) });
    }
  }
  return rows;
}
