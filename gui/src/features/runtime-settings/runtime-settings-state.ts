import type { HostEvent, RuntimeModel, RuntimeSettingsSnapshot, ThinkingLevel } from "../../contracts/host-contract";

export type RuntimeSettingsPhase = "idle" | "loading" | "ready" | "changing" | "error";
export type RuntimeSettingsMutation = "model" | "thinking" | "compaction";

export interface RuntimeSettingsState {
  projectPath: string | null;
  threadId: string | null;
  phase: RuntimeSettingsPhase;
  snapshot: RuntimeSettingsSnapshot | null;
  pendingMutation: RuntimeSettingsMutation | null;
  pendingCommandId: string | null;
  error: string | null;
}

export type RuntimeSettingsAction =
  | { type: "scope-selected"; projectPath: string | null; threadId: string | null }
  | { type: "refreshRequested"; projectPath: string; threadId: string }
  | { type: "mutation-requested"; mutation: RuntimeSettingsMutation; commandId: string }
  | { type: "command-failed"; commandId: string; message: string }
  | { type: "host-event"; event: HostEvent };

export function createInitialRuntimeSettingsState(): RuntimeSettingsState {
  return {
    projectPath: null,
    threadId: null,
    phase: "idle",
    snapshot: null,
    pendingMutation: null,
    pendingCommandId: null,
    error: null,
  };
}

export function modelKey(model: Pick<RuntimeModel, "provider" | "id">): string {
  return JSON.stringify([model.provider, model.id]);
}

export function nextModelKey(
  models: RuntimeModel[],
  currentModel: Pick<RuntimeModel, "provider" | "id"> | null | undefined,
): string | null {
  if (models.length === 0) return null;
  if (!currentModel) return modelKey(models[0]);

  const currentIndex = models.findIndex((model) => model.provider === currentModel.provider && model.id === currentModel.id);
  if (currentIndex === -1) return modelKey(models[0]);
  if (models.length === 1) return modelKey(models[0]);

  return modelKey(models[(currentIndex + 1) % models.length]);
}

export function nextThinkingLevel(
  levels: ThinkingLevel[],
  current: ThinkingLevel | null | undefined,
): ThinkingLevel | null {
  if (levels.length === 0) return null;
  const currentIndex = current === undefined || current === null ? -1 : levels.indexOf(current);
  return levels[(currentIndex + 1) % levels.length];
}

export function modelOptionLabels(models: RuntimeModel[]): Array<{ key: string; label: string }> {
  const nameCounts = new Map<string, number>();
  for (const model of models) nameCounts.set(model.name, (nameCounts.get(model.name) ?? 0) + 1);
  return models.map((model) => ({
    key: modelKey(model),
    label: nameCounts.get(model.name) === 1 ? model.name : `${model.name} · ${model.provider}`,
  }));
}

function isRuntimeSettingsError(code: string): boolean {
  return code.startsWith("runtime-settings-") || code === "runtime-model-not-found" ||
    code === "runtime-thinking-level-unsupported";
}

export function runtimeSettingsReducer(
  state: RuntimeSettingsState,
  action: RuntimeSettingsAction,
): RuntimeSettingsState {
  switch (action.type) {
    case "scope-selected": {
      if (state.projectPath === action.projectPath && state.threadId === action.threadId) return state;
      const hasScope = action.projectPath !== null && action.threadId !== null;
      return {
        projectPath: action.projectPath,
        threadId: action.threadId,
        phase: hasScope ? "loading" : "idle",
        snapshot: null,
        pendingMutation: null,
        pendingCommandId: null,
        error: null,
      };
    }
    case "refreshRequested":
      if (state.projectPath !== action.projectPath || state.threadId !== action.threadId) return state;
      return {
        ...state,
        phase: "loading",
        pendingMutation: null,
        pendingCommandId: null,
        error: null,
      };
    case "mutation-requested":
      if (!state.snapshot || state.pendingMutation) return state;
      return {
        ...state,
        phase: "changing",
        pendingMutation: action.mutation,
        pendingCommandId: action.commandId,
        error: null,
      };
    case "command-failed":
      if (action.commandId !== state.pendingCommandId) return state;
      return {
        ...state,
        phase: "error",
        pendingMutation: null,
        pendingCommandId: null,
        error: action.message,
      };
    case "host-event":
      if (action.event.type === "host.error" && isRuntimeSettingsError(action.event.code)) {
        if (action.event.commandId) {
          if (action.event.commandId !== state.pendingCommandId) return state;
        } else if (action.event.projectPath !== state.projectPath || action.event.threadId !== state.threadId) {
          return state;
        }
        return {
          ...state,
          phase: "error",
          pendingMutation: null,
          pendingCommandId: null,
          error: action.event.message,
        };
      }
      if (action.event.type !== "runtime.settings" ||
          action.event.projectPath !== state.projectPath || action.event.threadId !== state.threadId) {
        return state;
      }
      return {
        ...state,
        phase: "ready",
        snapshot: {
          currentModel: action.event.currentModel,
          thinkingLevel: action.event.thinkingLevel,
          ...(action.event.autoCompactionEnabled === undefined ? {} : { autoCompactionEnabled: action.event.autoCompactionEnabled }),
          availableModels: action.event.availableModels,
        },
        pendingMutation: null,
        pendingCommandId: null,
        error: null,
      };
  }
}
