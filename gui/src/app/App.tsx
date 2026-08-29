import { useCallback, useState } from "react";
import {
  HOST_CONTRACT_VERSION,
  type ApprovalPolicy,
  type ProjectSummary,
  type ThinkingLevel,
  type ThreadSummary,
} from "../contracts/host-contract";
import type { NativeBridge } from "../platform/native-bridge";
import { JarvisWorkspace, type AppRoute } from "./JarvisWorkspace";
import { useRendererController } from "./renderer/use-renderer-controller";

interface AppProps {
  bridge: NativeBridge;
}

export function App({ bridge }: AppProps) {
  const {
    state,
    settingsState,
    orchestrationState,
    accountsState,
    commandIssue,
    sendCommand,
    recordPrompt,
    respondToExtension,
    requestSettingsRefresh,
    requestWorktreeRefresh,
    scanAccounts,
    registerAccount,
    memoryState,
    refreshMemory,
    updateMemorySection,
    recallMemory,
    roleModelsState,
    refreshRoleModels,
    setRoleModel,
    attachmentsState,
    pickAttachments,
    removeAttachment,
    clearAttachments,
    ideState,
    refreshIdeTree,
    openIdeFile,
    closeIdeFile,
    saveIdeFile,
    runIdeFile,
    browserState,
    openBrowser,
    navigateBrowser,
    browserBack,
    browserForward,
    reloadBrowser,
    openExternal,
  } = useRendererController(bridge);
  const [route, setRoute] = useState<AppRoute>("conversation");
  const [returnRoute, setReturnRoute] = useState<AppRoute>("conversation");
  const [composerValue, setComposerValue] = useState("");

  const chooseProject = useCallback(() => {
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "project.choose" });
  }, [sendCommand]);

  const selectProject = useCallback((project: ProjectSummary) => {
    setRoute("conversation");
    sendCommand({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "project.select",
      projectId: project.id,
    });
  }, [sendCommand]);

  const selectThread = useCallback((thread: ThreadSummary) => {
    setRoute("conversation");
    sendCommand({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "thread.select",
      threadId: thread.id,
    });
  }, [sendCommand]);

  const openConversation = useCallback(() => {
    setRoute("conversation");
  }, []);

  const createThread = useCallback(() => {
    if (!state.project) return;
    sendCommand({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "thread.create",
      projectId: state.project.id,
    });
  }, [sendCommand, state.project]);

  const startRuntime = useCallback(() => {
    if (!state.project?.available || !state.thread) return;
    sendCommand({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.start",
      projectPath: state.project.path,
      threadId: state.thread.id,
    });
  }, [sendCommand, state.project, state.thread]);

  const stopRuntime = useCallback(() => {
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "runtime.stop" });
  }, [sendCommand]);

  const abortRuntime = useCallback(() => {
    sendCommand({ contractVersion: HOST_CONTRACT_VERSION, type: "runtime.abort" });
  }, [sendCommand]);

  const setRetryAuto = useCallback((enabled: boolean) => {
    if (!state.project || !state.thread) return;
    sendCommand({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.retry.setAuto",
      projectId: state.project.id,
      threadId: state.thread.id,
      enabled,
    });
  }, [sendCommand, state.project, state.thread]);

  const setApprovalPolicy = useCallback((policy: ApprovalPolicy) => {
    if (!state.project || !state.thread) return;
    sendCommand({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "thread.setApprovalPolicy",
      projectId: state.project.id,
      threadId: state.thread.id,
      policy,
    });
  }, [sendCommand, state.project, state.thread]);

  const submitPrompt = useCallback((value = composerValue) => {
    const text = value.trim();
    const runtimeStatus = state.runtime.status;
    if (!text || !state.thread || !["ready", "busy"].includes(runtimeStatus)) return;

    recordPrompt(`prompt-${Date.now().toString(36)}`, text);
    setComposerValue("");
    const attachmentIds = attachmentsState.attachments.map((a) => a.id);
    sendCommand({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.prompt",
      text,
      ...(attachmentIds.length > 0 ? { attachmentIds } : {}),
      ...(runtimeStatus === "busy" ? { delivery: "followUp" as const } : {}),
    });
    if (attachmentIds.length > 0) clearAttachments();
  }, [composerValue, recordPrompt, sendCommand, state.runtime.status, state.thread, attachmentsState, clearAttachments]);

  const openSettings = useCallback(() => {
    if (!state.project || !state.thread) return;
    setReturnRoute(route === "settings" ? "conversation" : route);
    setRoute("settings");
    requestSettingsRefresh(state.project.path, state.thread.id);
    sendCommand({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.settings.refresh",
      projectId: state.project.id,
      threadId: state.thread.id,
    });
  }, [requestSettingsRefresh, route, sendCommand, state.project, state.thread]);

  const refreshSettings = useCallback(() => {
    if (!state.project || !state.thread) return;
    requestSettingsRefresh(state.project.path, state.thread.id);
    sendCommand({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.settings.refresh",
      projectId: state.project.id,
      threadId: state.thread.id,
    });
  }, [requestSettingsRefresh, sendCommand, state.project, state.thread]);

  const openWorktree = useCallback(() => {
    if (!state.project || !state.thread) return;
    setRoute("worktree");
    requestWorktreeRefresh(state.project.id, state.thread.id);
    sendCommand({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "orchestration.refresh",
      projectId: state.project.id,
      threadId: state.thread.id,
    });
  }, [requestWorktreeRefresh, sendCommand, state.project, state.thread]);

  const refreshWorktree = useCallback(() => {
    if (!state.project || !state.thread) return;
    requestWorktreeRefresh(state.project.id, state.thread.id);
    sendCommand({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "orchestration.refresh",
      projectId: state.project.id,
      threadId: state.thread.id,
    });
  }, [requestWorktreeRefresh, sendCommand, state.project, state.thread]);

  const selectModel = useCallback((provider: string, modelId: string) => {
    if (!state.project || !state.thread) return;
    sendCommand({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.settings.setModel",
      projectId: state.project.id,
      threadId: state.thread.id,
      provider,
      modelId,
    });
  }, [sendCommand, state.project, state.thread]);

  const setThinkingLevel = useCallback((level: ThinkingLevel) => {
    if (!state.project || !state.thread) return;
    sendCommand({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.settings.setThinkingLevel",
      projectId: state.project.id,
      threadId: state.thread.id,
      level,
    });
  }, [sendCommand, state.project, state.thread]);

  return (
    <JarvisWorkspace
      state={state}
      settingsState={settingsState}
      orchestrationState={orchestrationState}
      accountsState={accountsState}
      route={route}
      composerValue={composerValue}
      commandIssue={commandIssue}
      onComposerChange={setComposerValue}
      onSubmitPrompt={submitPrompt}
      onChooseProject={chooseProject}
      onSelectProject={selectProject}
      onSelectThread={selectThread}
      onOpenConversation={openConversation}
      onCreateThread={createThread}
      onStartRuntime={startRuntime}
      onStopRuntime={stopRuntime}
      onAbortRuntime={abortRuntime}
      onRespondToExtension={respondToExtension}
      onOpenSettings={openSettings}
      onCloseSettings={() => setRoute(returnRoute === "settings" ? "conversation" : returnRoute)}
      onOpenWorktree={openWorktree}
      onRefreshSettings={refreshSettings}
      onRefreshWorktree={refreshWorktree}
      onSelectModel={selectModel}
      onSetThinkingLevel={setThinkingLevel}
      onSetRetryAuto={setRetryAuto}
      onSetApprovalPolicy={setApprovalPolicy}
      onScanAccounts={scanAccounts}
      onRegisterAccount={registerAccount}
      memoryState={memoryState}
      onRefreshMemory={refreshMemory}
      onUpdateMemorySection={updateMemorySection}
      onRecallMemory={recallMemory}
      roleModelsState={roleModelsState}
      onRefreshRoleModels={refreshRoleModels}
      onSetRoleModel={setRoleModel}
      attachmentsState={attachmentsState}
      onPickAttachments={pickAttachments}
      onRemoveAttachment={removeAttachment}
      ideState={ideState}
      onRefreshIdeTree={refreshIdeTree}
      onOpenIdeFile={openIdeFile}
      onCloseIdeFile={closeIdeFile}
      onSaveIdeFile={saveIdeFile}
      onRunIdeFile={runIdeFile}
      browserState={browserState}
      onOpenBrowser={openBrowser}
      onNavigateBrowser={navigateBrowser}
      onBrowserBack={browserBack}
      onBrowserForward={browserForward}
      onReloadBrowser={reloadBrowser}
      onOpenExternal={openExternal}
    />
  );
}
