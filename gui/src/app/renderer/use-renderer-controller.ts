import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { HOST_CONTRACT_VERSION, type ExtensionResponse, type HostCommandInput } from "../../contracts/host-contract";
import type { OrchestrationState } from "../../features/orchestration/orchestration-state";
import { createInitialOrchestrationState, orchestrationReducer } from "../../features/orchestration/orchestration-state";
import { createInitialRuntimeSettingsState, runtimeSettingsReducer } from "../../features/runtime-settings/runtime-settings-state";
import type { RuntimeSettingsState } from "../../features/runtime-settings/runtime-settings-state";
import { accountsReducer, createInitialAccountsState } from "../../features/accounts/accounts-state";
import type { AccountsState } from "../../features/accounts/accounts-state";
import { createInitialMemoryState, memoryReducer } from "../../features/memory/memory-state";
import type { MemoryState } from "../../features/memory/memory-state";
import { createInitialRoleModelsState, roleModelsReducer } from "../../features/role-models/role-models-state";
import type { RoleModelsState } from "../../features/role-models/role-models-state";
import { attachmentsReducer, createInitialAttachmentsState } from "../../features/attachments/attachments-state";
import type { AttachmentsState } from "../../features/attachments/attachments-state";
import { createInitialIdeState, ideReducer } from "../../features/ide/ide-state";
import type { IdeState } from "../../features/ide/ide-state";
import { createInitialBrowserState, browserReducer } from "../../features/browser/browser-state";
import type { BrowserState } from "../../features/browser/browser-state";
import type { MemorySectionField, AgentRole } from "../../contracts/host-contract";
import { createInitialTaskState, taskReducer } from "../../features/task/task-reducer";
import type { ApprovalTimelineItem, TaskState } from "../../features/task/task-state";
import type { NativeBridge } from "../../platform/native-bridge";

export interface RendererController {
  state: TaskState;
  settingsState: RuntimeSettingsState;
  orchestrationState: OrchestrationState;
  accountsState: AccountsState;
  memoryState: MemoryState;
  roleModelsState: RoleModelsState;
  attachmentsState: AttachmentsState;
  ideState: IdeState;
  commandIssue: string | null;
  sendCommand: (command: HostCommandInput) => void;
  recordPrompt: (id: string, text: string) => void;
  respondToExtension: (item: ApprovalTimelineItem, response: ExtensionResponse) => void;
  requestSettingsRefresh: (projectPath: string, threadId: string) => void;
  requestWorktreeRefresh: (projectId: string, threadId: string) => void;
  scanAccounts: () => void;
  registerAccount: (provider: string, source: string) => void;
  refreshMemory: (projectId: string) => void;
  updateMemorySection: (projectId: string, field: MemorySectionField, value: string) => void;
  recallMemory: (projectId: string, query: string) => void;
  refreshRoleModels: (projectId: string, threadId: string) => void;
  setRoleModel: (projectId: string, threadId: string, role: AgentRole, provider: string, modelId: string) => void;
  pickAttachments: () => void;
  removeAttachment: (attachmentId: string) => void;
  clearAttachments: () => void;
  refreshIdeTree: (projectId: string) => void;
  openIdeFile: (projectId: string, nodeId: string) => void;
  saveIdeFile: (projectId: string, documentId: string, text: string) => void;
  runIdeFile: (projectId: string, threadId: string, nodeId: string) => void;
  closeIdeFile: (documentId: string) => void;
  browserState: BrowserState;
  openBrowser: (url: string) => void;
  navigateBrowser: (tabId: string, url: string) => void;
  browserBack: (tabId: string) => void;
  browserForward: (tabId: string) => void;
  reloadBrowser: (tabId: string) => void;
  closeBrowser: (tabId: string) => void;
  openExternal: (url: string) => void;
}

function commandErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useRendererController(bridge: NativeBridge): RendererController {
  const [state, dispatch] = useReducer(taskReducer, undefined, createInitialTaskState);
  const [settingsState, settingsDispatch] = useReducer(
    runtimeSettingsReducer,
    undefined,
    createInitialRuntimeSettingsState,
  );
  const [orchestrationState, orchestrationDispatch] = useReducer(
    orchestrationReducer,
    undefined,
    createInitialOrchestrationState,
  );
  const [accountsState, accountsDispatch] = useReducer(
    accountsReducer,
    undefined,
    createInitialAccountsState,
  );
  const [memoryState, memoryDispatch] = useReducer(
    memoryReducer,
    undefined,
    createInitialMemoryState,
  );
  const [roleModelsState, roleModelsDispatch] = useReducer(
    roleModelsReducer,
    undefined,
    createInitialRoleModelsState,
  );
  const [attachmentsState, attachmentsDispatch] = useReducer(
    attachmentsReducer,
    undefined,
    createInitialAttachmentsState,
  );
  const [ideState, ideDispatch] = useReducer(
    ideReducer,
    undefined,
    createInitialIdeState,
  );
  const [browserState, browserDispatch] = useReducer(
    browserReducer,
    undefined,
    createInitialBrowserState,
  );
  const [commandIssue, setCommandIssue] = useState<string | null>(null);
  const selectionRef = useRef<{ projectId?: string; threadId?: string }>({});

  useEffect(() => {
    selectionRef.current = {
      projectId: state.project?.id,
      threadId: state.thread?.id,
    };
    settingsDispatch({
      type: "scope-selected",
      projectPath: state.project?.path ?? null,
      threadId: state.thread?.id ?? null,
    });
    orchestrationDispatch({
      type: "selectionChanged",
      projectId: state.project?.id,
      threadId: state.thread?.id,
    });
  }, [state.project?.id, state.project?.path, state.thread?.id]);

  useEffect(() => {
    const unsubscribe = bridge.subscribe((event) => {
      dispatch({ type: "host-event", event });
      if (event.type === "runtime.settings" || (event.type === "host.error" && event.code.startsWith("runtime-settings-"))) {
        settingsDispatch({ type: "host-event", event });
      }
      if (event.type === "accounts.snapshot") {
        accountsDispatch({ type: "host-event", event });
      }
      if (event.type === "memory.snapshot" || event.type === "memory.recall.result") {
        memoryDispatch({ type: "host-event", event });
      }
      if (event.type === "runtime.roleModels.snapshot") {
        roleModelsDispatch({ type: "host-event", event });
      }
      if (event.type === "attachments.snapshot") {
        attachmentsDispatch({ type: "host-event", event });
      }
      if (event.type === "ide.tree" || event.type === "ide.document" || event.type === "ide.runResult") {
        ideDispatch({ type: "host-event", event });
      }
      if (event.type === "browser.page") {
        browserDispatch({ type: "page", page: event });
      }
      if (event.type === "workspace.snapshot") {
        orchestrationDispatch({
          type: "selectionChanged",
          projectId: event.selectedProjectId ?? undefined,
          threadId: event.selectedThreadId ?? undefined,
        });
      }
      if (event.type === "orchestration.snapshot") {
        orchestrationDispatch({ type: "snapshotReceived", event });
      }
      if (event.type === "host.error" && event.code.startsWith("orchestration-")) {
        const selectedProjectId = selectionRef.current.projectId;
        const selectedThreadId = selectionRef.current.threadId;
        if (!selectedProjectId || !selectedThreadId) return;
        orchestrationDispatch({
          type: "errorReceived",
          projectId: selectedProjectId,
          threadId: event.threadId ?? selectedThreadId,
          message: event.message,
        });
      }
    });
    return unsubscribe;
  }, [bridge]);

  const sendCommand = useCallback((command: HostCommandInput) => {
    setCommandIssue(null);
    void bridge.send(command).catch((error: unknown) => {
      setCommandIssue(commandErrorMessage(error));
    });
  }, [bridge]);

  const recordPrompt = useCallback((id: string, text: string) => {
    dispatch({ type: "prompt-sent", id, text });
  }, []);

  const respondToExtension = useCallback((item: ApprovalTimelineItem, response: ExtensionResponse) => {
    setCommandIssue(null);
    void bridge.send({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.respondToExtension",
      requestId: item.requestId,
      response,
    }).then(() => {
      dispatch({ type: "extension-resolved", requestId: item.requestId });
    }).catch((error: unknown) => {
      setCommandIssue(commandErrorMessage(error));
    });
  }, [bridge]);

  const requestSettingsRefresh = useCallback((projectPath: string, threadId: string) => {
    settingsDispatch({ type: "refreshRequested", projectPath, threadId });
  }, []);

  const requestWorktreeRefresh = useCallback((projectId: string, threadId: string) => {
    orchestrationDispatch({ type: "refreshRequested", projectId, threadId });
  }, []);

  const scanAccounts = useCallback(() => {
    accountsDispatch({ type: "scan-requested" });
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "accounts.detect" });
  }, [sendCommand]);

  const registerAccount = useCallback((provider: string, source: string) => {
    accountsDispatch({ type: "register-requested", provider, source });
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "accounts.register", provider, source });
  }, [sendCommand]);

  const refreshMemory = useCallback((projectId: string) => {
    memoryDispatch({ type: "refresh-requested" });
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "memory.refresh", projectId });
  }, [sendCommand]);

  const updateMemorySection = useCallback(
    (projectId: string, field: MemorySectionField, value: string) => {
      memoryDispatch({ type: "save-requested", field });
      sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "memory.updateSection", projectId, field, value });
    },
    [sendCommand],
  );

  const recallMemory = useCallback((projectId: string, query: string) => {
    memoryDispatch({ type: "recall-requested" });
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "memory.recall", projectId, query });
  }, [sendCommand]);

  const refreshRoleModels = useCallback((projectId: string, threadId: string) => {
    roleModelsDispatch({ type: "refresh-requested" });
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "runtime.roleModels.refresh", projectId, threadId });
  }, [sendCommand]);

  const setRoleModel = useCallback(
    (projectId: string, threadId: string, role: AgentRole, provider: string, modelId: string) => {
      roleModelsDispatch({ type: "set-requested", role });
      sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "runtime.roleModels.setModel", projectId, threadId, role, provider, modelId });
    },
    [sendCommand],
  );

  const pickAttachments = useCallback(() => {
    attachmentsDispatch({ type: "pick-requested" });
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "attachments.pick" });
  }, [sendCommand]);

  const removeAttachment = useCallback((attachmentId: string) => {
    attachmentsDispatch({ type: "remove-requested", attachmentId });
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "attachments.remove", attachmentId });
  }, [sendCommand]);

  const clearAttachments = useCallback(() => {
    attachmentsDispatch({ type: "clear-requested" });
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "attachments.clear" });
  }, [sendCommand]);

  const refreshIdeTree = useCallback((projectId: string) => {
    ideDispatch({ type: "tree-refresh-requested" });
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "ide.tree.refresh", projectId });
  }, [sendCommand]);

  const openIdeFile = useCallback((projectId: string, nodeId: string) => {
    ideDispatch({ type: "open-requested", nodeId });
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "ide.open", projectId, nodeId });
  }, [sendCommand]);

  const saveIdeFile = useCallback((projectId: string, documentId: string, text: string) => {
    ideDispatch({ type: "save-requested", documentId });
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "ide.save", projectId, documentId, text });
  }, [sendCommand]);

  const runIdeFile = useCallback((projectId: string, threadId: string, nodeId: string) => {
    ideDispatch({ type: "run-requested", nodeId });
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "ide.run", projectId, threadId, nodeId });
  }, [sendCommand]);

  const closeIdeFile = useCallback((documentId: string) => {
    ideDispatch({ type: "close-document", documentId });
  }, []);

  const openBrowser = useCallback((url: string) => {
    browserDispatch({ type: "open-requested", url });
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "browser.open", url });
  }, [sendCommand]);

  const navigateBrowser = useCallback((tabId: string, url: string) => {
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "browser.navigate", tabId, url });
  }, [sendCommand]);

  const browserBack = useCallback((tabId: string) => {
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "browser.back", tabId });
  }, [sendCommand]);

  const browserForward = useCallback((tabId: string) => {
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "browser.forward", tabId });
  }, [sendCommand]);

  const reloadBrowser = useCallback((tabId: string) => {
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "browser.reload", tabId });
  }, [sendCommand]);

  const closeBrowser = useCallback((tabId: string) => {
    browserDispatch({ type: "closed", tabId });
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "browser.close", tabId });
  }, [sendCommand]);

  const openExternal = useCallback((url: string) => {
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "inspector.openExternal", url });
  }, [sendCommand]);

  return {
    state,
    settingsState,
    orchestrationState,
    accountsState,
    memoryState,
    roleModelsState,
    attachmentsState,
    ideState,
    commandIssue,
    sendCommand,
    recordPrompt,
    respondToExtension,
    requestSettingsRefresh,
    requestWorktreeRefresh,
    scanAccounts,
    registerAccount,
    refreshMemory,
    updateMemorySection,
    recallMemory,
    refreshRoleModels,
    setRoleModel,
    pickAttachments,
    removeAttachment,
    clearAttachments,
    refreshIdeTree,
    openIdeFile,
    saveIdeFile,
    runIdeFile,
    closeIdeFile,
    browserState,
    openBrowser,
    navigateBrowser,
    browserBack,
    browserForward,
    reloadBrowser,
    closeBrowser,
    openExternal,
  };
}
