import "./jarvis-workspace.css";
import { useEffect, useReducer, useState, type ReactElement } from "react";
import {
  createInitialTabGroup,
  orderedTabs,
  workspaceTabsReducer,
  type TabViewMode,
  type WorkspaceTab,
} from "../features/tabs/workspace-tabs";
import {
  HOST_CONTRACT_VERSION,
  type AgentRole,
  type ApprovalPolicy,
  type ExtensionResponse,
  type MemorySectionField,
  type ProjectSummary,
  type ThinkingLevel,
  type ThreadSummary,
  type WorktreeSummary,
} from "../contracts/host-contract";
import type { OrchestrationState } from "../features/orchestration/orchestration-state";
import type { MemoryState } from "../features/memory/memory-state";
import { MemoryView } from "./memory/MemoryView";
import type { RoleModelsState } from "../features/role-models/role-models-state";
import { HarnessView } from "./harness/HarnessView";
import type { AttachmentsState } from "../features/attachments/attachments-state";
import type { IdeState } from "../features/ide/ide-state";
import { IdeView, IdeTreeNode } from "./ide/IdeView";
import { BrowserView } from "./browser/BrowserView";
import type { BrowserState } from "../features/browser/browser-state";import type { RuntimeSettingsState } from "../features/runtime-settings/runtime-settings-state";
import type { AccountsState } from "../features/accounts/accounts-state";
import { accountKey } from "../features/accounts/accounts-state";
import { modelKey, modelOptionLabels } from "../features/runtime-settings/runtime-settings-state";
import type { ApprovalTimelineItem, Diagnostic, TaskState, TimelineItem } from "../features/task/task-state";
import {
  Badge,
  Button,
  ChatComposer,
  EmptyState,
  StatusDot,
  Text,
  ApprovalIcon,
  type IconProps,
  CommandIcon,
  ConversationIcon,
  ProjectIcon,
  ReviewIcon,
  RuntimeIcon,
  SettingsIcon,
  SourceControlIcon,
  HarnessIcon,
  MemoryIcon,
  WorktreeIcon,
  SidebarLeftIcon,
  SidebarRightIcon,
} from "../design-system";

export type AppRoute = "conversation" | "settings" | "worktree";

export interface JarvisWorkspaceProps {
  state: TaskState;
  settingsState: RuntimeSettingsState;
  orchestrationState: OrchestrationState;
  accountsState: AccountsState;
  memoryState: MemoryState;
  roleModelsState: RoleModelsState;
  route: AppRoute;
  composerValue: string;
  commandIssue: string | null;
  onComposerChange: (value: string) => void;
  onSubmitPrompt: (value?: string) => void;
  onChooseProject: () => void;
  onSelectProject: (project: ProjectSummary) => void;
  onSelectThread: (thread: ThreadSummary) => void;
  onOpenConversation: () => void;
  onCreateThread: () => void;
  onStartRuntime: () => void;
  onStopRuntime: () => void;
  onAbortRuntime: () => void;
  onRespondToExtension: (item: ApprovalTimelineItem, response: ExtensionResponse) => void;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
  onOpenWorktree: () => void;
  onRefreshSettings: () => void;
  onRefreshWorktree: () => void;
  onSelectModel: (provider: string, modelId: string) => void;
  onSetThinkingLevel: (level: ThinkingLevel) => void;
  onSetRetryAuto: (enabled: boolean) => void;
  onSetApprovalPolicy: (policy: ApprovalPolicy) => void;
  onScanAccounts: () => void;
  onRegisterAccount: (provider: string, source: string) => void;
  onRefreshMemory: (projectId: string) => void;
  onUpdateMemorySection: (projectId: string, field: MemorySectionField, value: string) => void;
  onRecallMemory: (projectId: string, query: string) => void;
  onRefreshRoleModels: (projectId: string, threadId: string) => void;
  onSetRoleModel: (projectId: string, threadId: string, role: AgentRole, provider: string, modelId: string) => void;
  attachmentsState: AttachmentsState;
  onPickAttachments: () => void;
  onRemoveAttachment: (attachmentId: string) => void;
  ideState: IdeState;
  onRefreshIdeTree: (projectId: string) => void;
  onOpenIdeFile: (projectId: string, nodeId: string) => void;
  onCloseIdeFile: (documentId: string) => void;
  onSaveIdeFile: (projectId: string, documentId: string, text: string) => void;
  onRunIdeFile: (projectId: string, threadId: string, nodeId: string) => void;
  browserState: BrowserState;
  onOpenBrowser: (url: string) => void;
  onNavigateBrowser: (tabId: string, url: string) => void;
  onBrowserBack: (tabId: string) => void;
  onBrowserForward: (tabId: string) => void;
  onReloadBrowser: (tabId: string) => void;
  onOpenExternal: (url: string) => void;
}

type RuntimeStatus = TaskState["runtime"]["status"];

function formatValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (value === undefined) return "No additional details";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "Unserializable runtime details";
  }
}

function runtimeLabel(status: RuntimeStatus): string {
  switch (status) {
    case "busy": return "Running";
    case "starting": return "Starting";
    case "stopping": return "Stopping";
    case "ready": return "Ready";
    case "failed": return "Failed";
    case "stopped": return "Stopped";
  }
}

function runtimeVariant(status: RuntimeStatus): "success" | "warning" | "error" | "neutral" {
  if (status === "ready" || status === "busy") return "success";
  if (status === "starting" || status === "stopping") return "warning";
  if (status === "failed") return "error";
  return "neutral";
}

/* ---- Workspace tab strip -------------------------------------------------- */
function TabStrip({
  tabs,
  activeTabId,
  runningThreadIds,
  onActivate,
  onClose,
  onCreate,
  onPin,
  onUnpin,
  onCloseOthers,
  onCloseRight,
  canCreate,
  railCollapsed,
  onToggleRail,
  inspectorEligible,
  inspectorCollapsed,
  onToggleInspector,
  onOpenIde,
  onOpenBrowserTab,
}: {
  tabs: WorkspaceTab[];
  activeTabId: string | null;
  runningThreadIds: Set<string>;
  onActivate: (tab: WorkspaceTab) => void;
  onClose: (tab: WorkspaceTab) => void;
  onCreate: () => void;
  onOpenIde: () => void;
  onOpenBrowserTab: () => void;
  onPin: (tab: WorkspaceTab) => void;
  onUnpin: (tab: WorkspaceTab) => void;
  onCloseOthers: (tab: WorkspaceTab) => void;
  onCloseRight: (tab: WorkspaceTab) => void;
  canCreate: boolean;
  railCollapsed: boolean;
  onToggleRail: () => void;
  inspectorEligible: boolean;
  inspectorCollapsed: boolean;
  onToggleInspector: () => void;
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [menuTab, setMenuTab] = useState<string | null>(null);
  const closeMenus = () => { setAddOpen(false); setMenuTab(null); };
  return (
    <div className="jc-tabstrip">
      <span className="jc-tabstrip-lead">
        <button
          type="button"
          className="jc-panel-toggle"
          aria-label={railCollapsed ? "Show projects panel" : "Hide projects panel"}
          aria-pressed={!railCollapsed}
          title={railCollapsed ? "Show projects" : "Hide projects"}
          onClick={onToggleRail}
        >
          <SidebarLeftIcon size={16} />
        </button>
      </span>
      <div className="jc-tabstrip-tabs" role="tablist" aria-label="Workspace tabs">
        {tabs.map((tab, index) => {
          const active = tab.id === activeTabId;
          const running = tab.contentType === "agent" && runningThreadIds.has(tab.entityId);
          const canCloseRight = index < tabs.length - 1;
          return (
            <span
              key={tab.id}
              className="jc-wtab"
              data-active={active}
              data-preview={tab.isPreview ? "true" : undefined}
              data-pinned={tab.isPinned ? "true" : undefined}
              role="tab"
              aria-selected={active}
              onContextMenu={(event) => { event.preventDefault(); setMenuTab(tab.id); }}
            >
              <button type="button" className="jc-wtab-main" onClick={() => onActivate(tab)}>
                {tab.isPinned ? <span className="jc-wtab-pin" aria-hidden="true">●</span> : <ConversationIcon size={14} />}
                <span className="jc-wtab-title">{tab.label || "Untitled"}</span>
                {running ? <StatusDot variant="success" label="Running" isPulsing /> : null}
              </button>
              <button
                type="button"
                className="jc-wtab-close"
                aria-label={`Close ${tab.label || "tab"}`}
                title="Close tab"
                onClick={(event) => { event.stopPropagation(); onClose(tab); }}
              >
                ×
              </button>
              {menuTab === tab.id ? (
                <>
                  <div className="jc-wtab-addbackdrop" onClick={closeMenus} aria-hidden="true" />
                  <div className="jc-wtab-ctxmenu" role="menu">
                    {tab.isPinned ? (
                      <button type="button" role="menuitem" onClick={() => { closeMenus(); onUnpin(tab); }}>Unpin tab</button>
                    ) : (
                      <button type="button" role="menuitem" onClick={() => { closeMenus(); onPin(tab); }}>Pin tab</button>
                    )}
                    <button type="button" role="menuitem" disabled={tabs.length <= 1} onClick={() => { closeMenus(); onCloseOthers(tab); }}>Close others</button>
                    <button type="button" role="menuitem" disabled={!canCloseRight} onClick={() => { closeMenus(); onCloseRight(tab); }}>Close to the right</button>
                    <div className="jc-ctx-sep" />
                    <button type="button" role="menuitem" onClick={() => { closeMenus(); onClose(tab); }}>Close tab</button>
                  </div>
                </>
              ) : null}
            </span>
          );
        })}
        <div className="jc-wtab-addwrap">
          <button
            type="button"
            className="jc-wtab-add"
            aria-label="New tab"
            aria-haspopup="menu"
            aria-expanded={addOpen}
            title="New tab"
            onClick={() => setAddOpen((v) => !v)}
            disabled={!canCreate}
          >
            +
          </button>
          {addOpen ? (
            <>
              <div className="jc-wtab-addbackdrop" onClick={closeMenus} aria-hidden="true" />
              <div className="jc-wtab-addmenu" role="menu">
                <button type="button" role="menuitem" onClick={() => { closeMenus(); onCreate(); }}>
                  <ConversationIcon size={14} /> New conversation
                </button>
                <button type="button" role="menuitem" onClick={() => { closeMenus(); onOpenIde(); }}>
                  <ProjectIcon size={14} /> Open IDE
                </button>
                <button type="button" role="menuitem" onClick={() => { closeMenus(); onOpenBrowserTab(); }}>
                  <RuntimeIcon size={14} /> Open Browser
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>
      {inspectorEligible ? (
        <button
          type="button"
          className="jc-panel-toggle"
          aria-label={inspectorCollapsed ? "Show runtime inspector" : "Hide runtime inspector"}
          aria-pressed={!inspectorCollapsed}
          title={inspectorCollapsed ? "Show inspector" : "Hide inspector"}
          onClick={onToggleInspector}
        >
          <SidebarRightIcon size={16} />
        </button>
      ) : null}
      <button type="button" className="jc-command-entry" aria-label="Open command palette">
        <CommandIcon size={14} /> Command
      </button>
    </div>
  );
}

/* ---- Left rail: VS Code-style activity bar + single switchable panel ------ */
type RailView = "explorer" | "threads" | "source-control";

function Rail({
  state,
  ideState,
  railView,
  onSetRailView,
  onChooseProject,
  onSelectProject,
  onSelectThread,
  onCreateThread,
  onOpenSettings,
  onRefreshIdeTree,
  onOpenFileTab,
}: Pick<JarvisWorkspaceProps, "state" | "ideState" | "onChooseProject" | "onSelectProject" | "onSelectThread" | "onCreateThread" | "onOpenSettings" | "onRefreshIdeTree"> & {
  railView: RailView;
  onSetRailView: (v: RailView) => void;
  onOpenFileTab: (nodeId: string, name: string, preview: boolean) => void;
}) {
  const selectedProjectId = state.project?.id;
  const projectId = selectedProjectId ?? null;
  const hasSession = Boolean(state.project && state.thread);

  useEffect(() => {
    if (railView === "explorer" && projectId && ideState.roots.length === 0 && !ideState.treeLoading) {
      onRefreshIdeTree(projectId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [railView, projectId]);

  const ACTIVITY: Array<{ view: RailView; label: string; Icon: (p: IconProps) => ReactElement }> = [
    { view: "explorer", label: "Explorer", Icon: ProjectIcon },
    { view: "threads", label: "Threads", Icon: ConversationIcon },
    { view: "source-control", label: "Source Control", Icon: SourceControlIcon },
  ];

  return (
    <aside className="jc-rail" aria-label="Navigator">
      <nav className="jc-activity-bar" aria-label="Activity bar">
        {ACTIVITY.map(({ view, label, Icon }) => (
          <button
            key={view}
            type="button"
            className="jc-activity-item"
            data-selected={railView === view}
            aria-label={label}
            aria-pressed={railView === view}
            title={label}
            onClick={() => onSetRailView(view)}
          >
            <Icon size={20} />
          </button>
        ))}
        <div className="jc-activity-spacer" />
        <button
          type="button"
          className="jc-activity-item"
          aria-label="Settings"
          title="Settings"
          disabled={!hasSession}
          onClick={onOpenSettings}
        >
          <SettingsIcon size={20} />
        </button>
      </nav>

      <div className="jc-rail-panel">
        {railView === "explorer" ? (
          <>
            <div className="jc-rail-panel-head">
              <span className="jc-section-label">Explorer</span>
              {projectId ? (
                <button type="button" className="jc-icon-button" aria-label="Refresh files" title="Refresh" onClick={() => onRefreshIdeTree(projectId)}>
                  {ideState.treeLoading ? "…" : "↻"}
                </button>
              ) : null}
            </div>
            <div className="jc-rail-scroll">
              {!projectId ? (
                <Text type="supporting" display="block">Select a project to browse files.</Text>
              ) : ideState.roots.length === 0 && !ideState.treeLoading ? (
                <div className="jc-empty-note">No files.</div>
              ) : (
                ideState.roots.map((node) => (
                  <IdeTreeNode
                    key={node.id}
                    node={node}
                    depth={0}
                    onOpen={(id, name) => onOpenFileTab(id, name, true)}
                    onOpenPinned={(id, name) => onOpenFileTab(id, name, false)}
                  />
                ))
              )}
            </div>
          </>
        ) : null}

        {railView === "threads" ? (
          <>
            <div className="jc-rail-panel-head">
              <span className="jc-section-label">Projects & Threads</span>
              <button type="button" className="jc-icon-button" aria-label="Add workspace" onClick={onChooseProject}>+</button>
            </div>
            <div className="jc-rail-scroll">
              {state.projects.length === 0 ? (
                <Text type="supporting" display="block">No projects loaded</Text>
              ) : null}
              {state.projects.map((project) => {
                const projectThreads = state.threads.filter((thread) => thread.projectId === project.id);
                const isSelectedProject = project.id === selectedProjectId;
                return (
                  <div key={project.id}>
                    <button
                      type="button"
                      className="jc-nav-item jc-project-row"
                      data-selected={isSelectedProject}
                      onClick={() => onSelectProject(project)}
                    >
                      <ProjectIcon size={15} />
                      {project.name}
                      <StatusDot
                        variant={project.available ? "success" : "warning"}
                        label={project.available ? "Available" : "Unavailable"}
                      />
                    </button>
                    {isSelectedProject
                      ? projectThreads.map((thread) => (
                          <button
                            key={thread.id}
                            type="button"
                            className="jc-branch"
                            data-selected={thread.id === state.thread?.id}
                            onClick={() => onSelectThread(thread)}
                          >
                            <WorktreeIcon size={14} />
                            {thread.title || "Untitled thread"}
                            {thread.status === "running" ? (
                              <span className="jc-branch-tag">
                                <StatusDot variant="success" label="Running" isPulsing />
                              </span>
                            ) : null}
                          </button>
                        ))
                      : null}
                    {isSelectedProject ? (
                      <button type="button" className="jc-branch" onClick={onCreateThread}>
                        <span aria-hidden="true">+</span> New thread
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </>
        ) : null}

        {railView === "source-control" ? (
          <>
            <div className="jc-rail-panel-head">
              <span className="jc-section-label">Source Control</span>
            </div>
            <div className="jc-rail-scroll">
              <div className="jc-empty-note">
                Native Git status, structured diff, and exact-path revert exist in the host contract; the
                renderer surface is reintegrated one seam at a time and is not live in this panel yet.
              </div>
            </div>
          </>
        ) : null}
      </div>
    </aside>
  );
}

/* ---- Timeline ------------------------------------------------------------- */
function ApprovalCard({ item, onRespond }: { item: ApprovalTimelineItem; onRespond: JarvisWorkspaceProps["onRespondToExtension"] }) {
  const isConfirm = item.method === "confirm";
  return (
    <div className="jc-approval" aria-live="polite">
      <div className="jc-approval-title"><ApprovalIcon size={15} /> {item.title}</div>
      {item.message ? <p className="jc-approval-body">{item.message}</p> : null}
      {!isConfirm && item.status === "pending" ? (
        <p className="jc-approval-body">This request requires a native input surface; no value is guessed in the renderer.</p>
      ) : null}
      {isConfirm && item.status === "pending" ? (
        <div className="jc-approval-actions">
          <Button label="Approve" variant="primary" onClick={() => onRespond(item, { kind: "confirm", confirmed: true })} />
          <Button className="jc-decline" label="Decline" variant="ghost" onClick={() => onRespond(item, { kind: "confirm", confirmed: false })} />
        </div>
      ) : (
        <Text type="supporting">{item.status === "answered" ? "Answered" : "Pending"}</Text>
      )}
    </div>
  );
}

function TimelineEntry({ item, onRespondToExtension }: { item: TimelineItem; onRespondToExtension: JarvisWorkspaceProps["onRespondToExtension"] }) {
  switch (item.kind) {
    case "user":
      return (
        <div className="jc-turn" data-sender="user">
          <div className="jc-turn-content"><div className="jc-bubble">{item.text}</div></div>
        </div>
      );
    case "assistant":
      return (
        <div className="jc-turn" data-sender="assistant">
          <div className="jc-turn-content">
            <div className="jc-bubble">
              {item.text}
              {item.status === "streaming" ? (
                <span className="jc-typing" aria-label="Jarvis is responding">
                  <span /><span /><span />
                </span>
              ) : null}
            </div>
          </div>
        </div>
      );
    case "tool":
      return (
        <div className="jc-turn" data-sender="assistant">
          <div className="jc-turn-content">
            <div className="jc-tool-card" data-status={item.status}>
              <details className="jc-tool-details" open={item.status === "running"}>
                <summary>
                  <b>{item.toolName}</b>
                  <span className="jc-tool-status">
                    <StatusDot
                      variant={item.status === "running" ? "success" : item.status === "failed" ? "error" : "neutral"}
                      label={item.status}
                      isPulsing={item.status === "running"}
                    />
                    {item.status}
                  </span>
                </summary>
                {item.args !== undefined ? (
                  <div className="jc-tool-section">
                    <div className="jc-tool-section-label">Arguments</div>
                    <pre className="jc-tool-body">{formatValue(item.args)}</pre>
                  </div>
                ) : null}
                {item.result !== undefined ? (
                  <div className="jc-tool-section">
                    <div className="jc-tool-section-label">Result</div>
                    <pre className="jc-tool-body">{formatValue(item.result)}</pre>
                  </div>
                ) : null}
              </details>
            </div>
          </div>
        </div>
      );
    case "approval":
      return <ApprovalCard item={item} onRespond={onRespondToExtension} />;
    case "error":
      return (
        <div className="jc-turn" data-sender="assistant">
          <div className="jc-turn-content"><div className="jc-bubble" role="alert">{item.text}</div></div>
        </div>
      );
  }
}

function Diagnostics({ diagnostics }: { diagnostics: Diagnostic[] }) {
  if (diagnostics.length === 0) return null;
  return (
    <div className="jc-tool-card" aria-label="Runtime diagnostics">
      <div className="jc-tool-head"><b>Diagnostics</b><span className="jc-tool-status"><Badge label={diagnostics.length} variant="warning" /></span></div>
      <pre className="jc-tool-body">{diagnostics.slice(-5).map((d) => d.message).join("\n")}</pre>
    </div>
  );
}

/* ---- Conversation page ---------------------------------------------------- */
function ConversationPage({
  state,
  composerValue,
  commandIssue,
  viewMode,
  onToggleViewMode,
  settingsState,
  onSelectModel,
  onSetThinkingLevel,
  onSetApprovalPolicy,
  onComposerChange,
  onSubmitPrompt,
  onChooseProject,
  onSelectProject,
  onCreateThread,
  onStartRuntime,
  onAbortRuntime,
  onRespondToExtension,
  attachmentsState,
  onPickAttachments,
  onRemoveAttachment,
}: Pick<JarvisWorkspaceProps, "state" | "composerValue" | "commandIssue" | "onComposerChange" | "onSubmitPrompt" | "onChooseProject" | "onSelectProject" | "onCreateThread" | "onStartRuntime" | "onAbortRuntime" | "onRespondToExtension" | "attachmentsState" | "onPickAttachments" | "onRemoveAttachment"> & { viewMode: TabViewMode; onToggleViewMode: () => void; settingsState: RuntimeSettingsState; onSelectModel: (provider: string, modelId: string) => void; onSetThinkingLevel: (level: ThinkingLevel) => void; onSetApprovalPolicy: (policy: ApprovalPolicy) => void; }) {
  const canCompose = Boolean(state.thread && ["ready", "busy"].includes(state.runtime.status));

  if (!state.project || !state.thread) {
    return (
      <div className="jc-timeline">
        <EmptyState
          title={!state.project ? "Open a workspace" : "Start a thread"}
          description={!state.project
            ? "Choose a local project folder to give Jarvis a native work boundary."
            : "Create a thread for this workspace. Its runtime and approval policy stay scoped to the thread."}
          actions={!state.project
            ? <Button label="Add workspace" variant="primary" onClick={onChooseProject} />
            : <Button label="New thread" variant="primary" onClick={onCreateThread} />}
        />
      </div>
    );
  }

  const showStartState = state.timeline.length === 0 && state.diagnostics.length === 0;

  return (
    <div className="jc-center">
      <div className="jc-view-toggle" role="group" aria-label="Conversation view mode">
        <button type="button" className="jc-viewmode-btn" data-selected={viewMode === "chat"} onClick={() => { if (viewMode !== "chat") onToggleViewMode(); }}>
          <ConversationIcon size={13} /> Chat
        </button>
        <button type="button" className="jc-viewmode-btn" data-selected={viewMode === "raw"} onClick={() => { if (viewMode !== "raw") onToggleViewMode(); }}>
          <RuntimeIcon size={13} /> Raw
        </button>
      </div>
      {viewMode === "raw" ? (
        <div className="jc-timeline">
          <RawEventView state={state} />
        </div>
      ) : (
        <div className="jc-timeline">
          {showStartState ? (
            <EmptyState
              title={state.runtime.status === "ready" ? "Send the first task" : "Start the runtime"}
              description={state.runtime.status === "ready"
                ? "Ask Jarvis to inspect the workspace or make a focused change."
                : "This thread is selected. Start the native runtime before sending a task."}
              actions={state.runtime.status !== "ready"
                ? <Button label="Start runtime" variant="primary" onClick={onStartRuntime} isDisabled={state.runtime.status === "starting" || state.runtime.status === "stopping" || !state.project.available} />
                : undefined}
            />
          ) : (
            state.timeline.map((item) => <TimelineEntry key={item.id} item={item} onRespondToExtension={onRespondToExtension} />)
          )}
          <Diagnostics diagnostics={state.diagnostics} />
        </div>
      )}
      {canCompose ? (
        <div className="jc-composer-wrap">
          {state.project ? (
            <button type="button" className="jc-project-pill" onClick={onChooseProject} title="Work in a project">
              <ProjectIcon size={13} /> {state.project.name}
            </button>
          ) : null}
          {attachmentsState.attachments.length > 0 ? (
            <div className="jc-attach-row" aria-label="Attached files">
              {attachmentsState.attachments.map((a) => (
                <span key={a.id} className="jc-attach-card">
                  <span className="jc-attach-thumb" aria-hidden="true"><ProjectIcon size={16} /></span>
                  <span className="jc-attach-meta">
                    <span className="jc-attach-name" title={a.path ?? a.name}>{a.name}</span>
                    <span className="jc-attach-kind">{a.kind.toUpperCase()}</span>
                  </span>
                  <button type="button" className="jc-attach-x" aria-label={`Remove ${a.name}`} onClick={() => onRemoveAttachment(a.id)}>×</button>
                </span>
              ))}
            </div>
          ) : null}
          <ChatComposer
            value={composerValue}
            onChange={onComposerChange}
            onSubmit={onSubmitPrompt}
            onStop={onAbortRuntime}
            isStopShown={state.runtime.status === "busy"}
            isDisabled={false}
            placeholder="Ask to Jarvis"
            status={commandIssue ? { type: "error", message: commandIssue } : undefined}
            footerActions={
              <ComposerToolbar
                state={state}
                settingsState={settingsState}
                onSelectModel={onSelectModel}
                onSetThinkingLevel={onSetThinkingLevel}
                onSetApprovalPolicy={onSetApprovalPolicy}
                onOpenSettings={onChooseProject}
                projects={state.projects}
                onSelectProject={onSelectProject}
                onPickFiles={onPickAttachments}
                queued={state.followUps.length}
              />
            }
          />
        </div>
      ) : null}
    </div>
  );
}

/* ChatGPT-style composer toolbar rendered in the composer footer.
   Live (host-backed): model, effort, approval policy. Placeholder (no contract):
   file attach = unavailable, voice = planned. Project opens the native picker. */
function ComposerToolbar({
  state,
  settingsState,
  onSelectModel,
  onSetThinkingLevel,
  onSetApprovalPolicy,
  onOpenSettings,
  projects,
  onSelectProject,
  onPickFiles,
  queued,
}: {
  state: TaskState;
  settingsState: RuntimeSettingsState;
  onSelectModel: (provider: string, modelId: string) => void;
  onSetThinkingLevel: (level: ThinkingLevel) => void;
  onSetApprovalPolicy: (policy: ApprovalPolicy) => void;
  onOpenSettings: () => void;
  projects: ProjectSummary[];
  onSelectProject: (project: ProjectSummary) => void;
  onPickFiles: () => void;
  queued: number;
}) {
  const [menu, setMenu] = useState<null | "model" | "approval" | "add">(null);
  const [sub, setSub] = useState<null | "model" | "effort">(null);
  const [projectSub, setProjectSub] = useState(false);
  const [projectQuery, setProjectQuery] = useState("");
  const snapshot = settingsState.snapshot;
  const models = snapshot?.availableModels ?? [];
  const currentModel = snapshot?.currentModel ?? null;
  const activeModel = currentModel ? models.find((m) => m.provider === currentModel.provider && m.id === currentModel.id) : undefined;
  const supportedLevels = activeModel?.supportedThinkingLevels ?? [];
  const currentLevel = snapshot?.thinkingLevel ?? null;
  const policy = state.thread?.approvalPolicy ?? "manual";
  const isChanging = settingsState.phase === "changing" || settingsState.phase === "loading";
  const close = () => setMenu(null);
  const approvalLabel: Record<ApprovalPolicy, string> = {
    manual: "Approve for me",
    auto: "Auto-approved",
    skip: "Skip approvals",
  };
  return (
    <div className="jc-composer-toolbar">
      {/* ---- left group: add + approval ---- */}
      <div className="jc-ct-wrap">
        <button type="button" className="jc-ct-icon" aria-haspopup="menu" aria-expanded={menu === "add"} aria-label="Add" title="Add" onClick={() => { setProjectSub(false); setMenu(menu === "add" ? null : "add"); }}>
          <PlusGlyph />
        </button>
        {menu === "add" ? (
          <>
            <div className="jc-wtab-addbackdrop" onClick={close} aria-hidden="true" />
            <div className="jc-ct-menu jc-ct-menu-up jc-ct-menu-wide" role="menu">
              {projectSub ? (
                <>
                  <button type="button" className="jc-ct-back" onClick={() => setProjectSub(false)}>‹ Work in a project</button>
                  <div className="jc-ct-search">
                    <input
                      type="text"
                      className="jc-ct-search-input"
                      placeholder="Search projects"
                      value={projectQuery}
                      onChange={(e) => setProjectQuery(e.target.value)}
                      aria-label="Search projects"
                    />
                  </div>
                  {projects
                    .filter((p) => p.name.toLowerCase().includes(projectQuery.trim().toLowerCase()))
                    .map((p) => (
                      <button key={p.id} type="button" role="menuitemradio" aria-checked={state.project?.id === p.id} data-selected={state.project?.id === p.id} onClick={() => { close(); onSelectProject(p); }}>
                        <ProjectIcon size={14} /> {p.name}
                        {state.project?.id === p.id ? <span className="jc-ct-check" aria-hidden="true"> ✓</span> : null}
                      </button>
                    ))}
                  <div className="jc-ct-menu-sep" />
                  <button type="button" role="menuitem" onClick={() => { close(); onOpenSettings(); }}>
                    <PlusGlyph /> New project
                  </button>
                  <button type="button" role="menuitem" disabled title="Un-scoping a project needs a runtime contract (planned)">
                    Don&apos;t work in a project <span className="jc-menu-badge" data-kind="planned">planned</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="jc-ct-menu-label">Add</div>
                  <button type="button" role="menuitem" onClick={() => { close(); onPickFiles(); }}>
                    <ClipGlyph /> Files and folders
                  </button>
                  <button type="button" role="menuitem" onClick={() => { setProjectQuery(""); setProjectSub(true); }}>
                    <ProjectIcon size={14} /> Work in a project <span className="jc-menu-hint">Choose project for new chats</span>
                  </button>
                  <button type="button" role="menuitem" disabled title="Goals need a runtime contract (planned)">
                    <TargetGlyph /> Goal <span className="jc-menu-badge" data-kind="planned">planned</span>
                  </button>
                  <button type="button" role="menuitem" disabled title="Plan mode needs a runtime contract (planned)">
                    <BulbGlyph /> Plan mode <span className="jc-menu-badge" data-kind="planned">planned</span>
                  </button>
                  <button type="button" role="menuitem" disabled title="Skill recording needs a runtime contract (planned)">
                    <RecordGlyph /> Record a skill <span className="jc-menu-badge" data-kind="planned">planned</span>
                  </button>
                  <div className="jc-ct-menu-label">Plugins</div>
                  <button type="button" role="menuitem" disabled title="Plugins need a runtime contract (planned)">
                    Plugins <span className="jc-menu-badge" data-kind="planned">planned</span>
                  </button>
                </>
              )}
            </div>
          </>
        ) : null}
      </div>

      {/* approval policy (3-option popover, live) */}
      <div className="jc-ct-wrap">
        <button type="button" className="jc-ct-text" aria-haspopup="menu" aria-expanded={menu === "approval"} title="Approval policy" onClick={() => setMenu(menu === "approval" ? null : "approval")}>
          <ApprovalIcon size={14} /> {approvalLabel[policy]}
        </button>
        {menu === "approval" ? (
          <>
            <div className="jc-wtab-addbackdrop" onClick={close} aria-hidden="true" />
            <div className="jc-ct-menu jc-ct-menu-up jc-ct-menu-wide" role="menu">
              <div className="jc-ct-menu-title">How should Jarvis actions be approved?</div>
              {APPROVAL_OPTIONS.map((opt) => (
                <button key={opt.policy} type="button" role="menuitemradio" aria-checked={opt.policy === policy}
                  data-danger={opt.danger ? "true" : undefined}
                  onClick={() => { close(); onSetApprovalPolicy(opt.policy); }}>
                  <span className="jc-ct-opt">
                    <span className="jc-ct-opt-title">{opt.title}{opt.policy === policy ? <span className="jc-ct-check" aria-hidden="true"> ✓</span> : null}</span>
                    <span className="jc-ct-opt-note">{opt.note}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : null}
      </div>

      {queued > 0 ? <span className="jc-ct-queued"><Badge label={`${queued} queued`} variant="info" /></span> : null}

      {/* ---- flex spacer pushes the model + voice to the right ---- */}
      <span className="jc-ct-grow" />

      {/* model pill -> Model / Effort / Speed / Reset popover */}
      <div className="jc-ct-wrap">
        <button type="button" className="jc-ct-pill" aria-haspopup="menu" aria-expanded={menu === "model"} disabled={models.length === 0} onClick={() => { setSub(null); setMenu(menu === "model" ? null : "model"); }}>
          <span className="jc-ct-model">{currentModel?.name ?? "Model"}</span>
          {currentLevel ? <span className="jc-ct-variant">{titleCase(currentLevel)}</span> : null}
          <span aria-hidden="true">▾</span>
        </button>
        {menu === "model" ? (
          <>
            <div className="jc-wtab-addbackdrop" onClick={close} aria-hidden="true" />
            <div className="jc-ct-menu jc-ct-menu-up jc-ct-menu-right jc-ct-menu-settings" role="menu">
              {sub === null ? (
                <>
                  <button type="button" role="menuitem" className="jc-ct-row" onClick={() => setSub("model")}>
                    <span>Model</span><span className="jc-ct-row-val">{currentModel?.name ?? "—"} ›</span>
                  </button>
                  <button type="button" role="menuitem" className="jc-ct-row" disabled={supportedLevels.length === 0} onClick={() => setSub("effort")}>
                    <span>Effort</span><span className="jc-ct-row-val">{currentLevel ? titleCase(currentLevel) : "—"} ›</span>
                  </button>
                  <button type="button" role="menuitem" className="jc-ct-row" disabled title="Speed lane needs a runtime contract (planned)">
                    <span>Speed</span><span className="jc-ct-row-val">Standard <span className="jc-menu-badge" data-kind="planned">planned</span></span>
                  </button>
                  <div className="jc-ct-menu-sep" />
                  <button type="button" role="menuitem" className="jc-ct-row jc-ct-row-muted" disabled={!currentLevel || currentLevel === "medium"} onClick={() => { onSetThinkingLevel("medium"); }}>
                    <span>Reset to default</span><span className="jc-ct-row-val" aria-hidden="true">↺</span>
                  </button>
                </>
              ) : sub === "model" ? (
                <>
                  <button type="button" className="jc-ct-back" onClick={() => setSub(null)}>‹ Model</button>
                  {models.map((m) => (
                    <button key={`${m.provider}:${m.id}`} type="button" role="menuitemradio" aria-checked={currentModel?.provider === m.provider && currentModel?.id === m.id} disabled={isChanging} data-selected={currentModel?.provider === m.provider && currentModel?.id === m.id} onClick={() => { setSub(null); onSelectModel(m.provider, m.id); }}>
                      {m.name}{currentModel?.provider === m.provider && currentModel?.id === m.id ? <span className="jc-ct-check" aria-hidden="true"> ✓</span> : null}
                    </button>
                  ))}
                </>
              ) : (
                <>
                  <button type="button" className="jc-ct-back" onClick={() => setSub(null)}>‹ Effort</button>
                  {supportedLevels.map((level) => (
                    <button key={level} type="button" role="menuitemradio" aria-checked={level === currentLevel} disabled={isChanging} data-selected={level === currentLevel} onClick={() => { setSub(null); onSetThinkingLevel(level); }}>
                      {titleCase(level)}{level === currentLevel ? <span className="jc-ct-check" aria-hidden="true"> ✓</span> : null}
                    </button>
                  ))}
                </>
              )}
            </div>
          </>
        ) : null}
      </div>

      {/* voice (planned) — icon only, matches the reference mic */}
      <button type="button" className="jc-ct-icon" disabled aria-label="Voice input (planned)" title="Voice input needs a native contract (planned)">
        <MicGlyph />
      </button>
    </div>
  );
}

const APPROVAL_OPTIONS: { policy: ApprovalPolicy; title: string; note: string; danger?: boolean }[] = [
  { policy: "manual", title: "Ask for approval", note: "Always ask to edit external files and run tools" },
  { policy: "auto", title: "Approve for me", note: "Only ask for actions detected as potentially unsafe" },
  { policy: "skip", title: "Full access", note: "Unrestricted access to files and tools on your computer", danger: true },
];

function titleCase(s: string): string {
  return s.length ? s[0].toUpperCase() + s.slice(1) : s;
}

function PlusGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function ClipGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 11.5 12.5 20a5 5 0 0 1-7-7l8-8a3.5 3.5 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7.5-7.5" />
    </svg>
  );
}

function TargetGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function BulbGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5V16h8v-2.5A6 6 0 0 0 12 3Z" />
    </svg>
  );
}

function RecordGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
    </svg>
  );
}

function MicGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}

/* Raw view: the SAME conversation data as the chat view, rendered as raw
   structured event lines instead of chat bubbles. This is Orca's "same tab,
   two renderings" — not a separate data source, and not a faked console. */
function RawEventView({ state }: { state: TaskState }) {
  const lines = state.timeline.map((item) => {
    switch (item.kind) {
      case "user": return { t: "prompt", body: item.text };
      case "assistant": return { t: "assistant", body: item.text, streaming: item.status === "streaming" };
      case "tool": return { t: `tool:${item.toolName}`, body: { status: item.status, args: item.args, result: item.result } };
      case "approval": return { t: "approval", body: { method: item.method, title: item.title, status: item.status } };
      case "error": return { t: "error", body: item.text };
      default: return { t: "event", body: item };
    }
  });
  if (lines.length === 0 && state.diagnostics.length === 0) {
    return <p className="jc-inspector-unavailable">No runtime events yet. Raw events appear here as the session streams.</p>;
  }
  return (
    <pre className="jc-raw-stream" aria-label="Raw runtime events">
      {lines.map((l) => `[${l.t}] ${typeof l.body === "string" ? l.body : JSON.stringify(l.body)}`).join("\n")}
      {state.diagnostics.length > 0 ? "\n" + state.diagnostics.map((d) => `[diagnostic:${d.level}] ${d.message}`).join("\n") : ""}
    </pre>
  );
}

/* ---- Settings / Worktree routes ------------------------------------------ */
type SettingsCategory = "accounts" | "model" | "approval" | "context" | "runtime" | "git" | "artifacts" | "explorer" | "worktree-chat" | "appearance" | "general" | "shortcuts" | "diagnostics";

interface SettingsNavEntry {
  id: SettingsCategory;
  label: string;
  group: string;
  Icon: (p: IconProps) => ReactElement;
  badge?: { kind: "beta" | "planned" | "unavailable"; label: string };
}

const SETTINGS_NAV: SettingsNavEntry[] = [
  { id: "accounts", label: "AI Accounts", group: "Accounts", Icon: RuntimeIcon },
  { id: "model", label: "Model & Effort", group: "Agent", Icon: RuntimeIcon },
  { id: "approval", label: "Approval Policy", group: "Agent", Icon: ApprovalIcon },
  { id: "context", label: "Context", group: "Agent", Icon: ConversationIcon },
  { id: "runtime", label: "Jarvis Runtime", group: "Runtime", Icon: RuntimeIcon },
  { id: "git", label: "Git & Source Control", group: "Capabilities", Icon: SourceControlIcon },
  { id: "artifacts", label: "Artifacts", group: "Capabilities", Icon: ReviewIcon, badge: { kind: "beta", label: "beta" } },
  { id: "explorer", label: "Explorer & Files", group: "Capabilities", Icon: ProjectIcon },
  { id: "worktree-chat", label: "Worktree Chat", group: "Capabilities", Icon: WorktreeIcon, badge: { kind: "planned", label: "planned" } },
  { id: "general", label: "General", group: "General", Icon: SettingsIcon },
  { id: "appearance", label: "Appearance", group: "General", Icon: ReviewIcon },
  { id: "shortcuts", label: "Keyboard Shortcuts", group: "Advanced", Icon: CommandIcon, badge: { kind: "planned", label: "planned" } },
  { id: "diagnostics", label: "Diagnostics", group: "Advanced", Icon: RuntimeIcon },
];

function SettingRow({ title, description, control }: { title: string; description?: string; control: ReactElement }) {
  return (
    <div className="jc-settings-row">
      <div className="txt">
        <div className="t">{title}</div>
        {description ? <div className="d">{description}</div> : null}
      </div>
      <div className="ctl">{control}</div>
    </div>
  );
}

function Toggle({ on, label }: { on: boolean; label: string }) {
  // Presentation-only in UI-4: no toggle setting is host-backed yet, so these
  // reflect state without a mutation path. Wired when a settings contract lands.
  return <button type="button" className="jc-toggle" data-on={on} role="switch" aria-checked={on} aria-label={label} disabled />;
}

/* Live model + effort control — host-backed via runtime.settings.setModel /
   setThinkingLevel. Shared by the inspector Runtime mode AND the settings Model
   category so there is one control, not two drifting copies. */
function ModelEffortControl({
  settingsState,
  onSelectModel,
  onSetThinkingLevel,
}: {
  settingsState: RuntimeSettingsState;
  onSelectModel: (provider: string, modelId: string) => void;
  onSetThinkingLevel: (level: ThinkingLevel) => void;
}) {
  const snapshot = settingsState.snapshot;
  const models = snapshot?.availableModels ?? [];
  const currentModel = snapshot?.currentModel ?? null;
  const currentKey = currentModel ? modelKey(currentModel) : "";
  const labels = modelOptionLabels(models);
  const activeModel = currentModel
    ? models.find((m) => m.provider === currentModel.provider && m.id === currentModel.id)
    : undefined;
  const supportedLevels: ThinkingLevel[] = activeModel?.supportedThinkingLevels ?? [];
  const currentLevel = snapshot?.thinkingLevel ?? null;
  const isChanging = settingsState.phase === "changing" || settingsState.phase === "loading";

  if (models.length === 0) {
    return <p className="jc-inspector-unavailable">No live session — the model catalog appears once the runtime is ready.</p>;
  }
  return (
    <div className="jc-select-row">
      <label className="jc-select">
        <span className="k" style={{ color: "var(--jc-text-secondary)" }}>model</span>
        <select
          aria-label="Model"
          value={currentKey}
          disabled={isChanging}
          style={{ marginLeft: "auto", background: "transparent", color: "inherit", border: "none" }}
          onChange={(event) => {
            const model = models.find((m) => modelKey(m) === event.target.value);
            if (model) onSelectModel(model.provider, model.id);
          }}
        >
          {labels.map((option) => (
            <option key={option.key} value={option.key}>{option.label}</option>
          ))}
        </select>
      </label>
      <div className="jc-effort-chips" role="group" aria-label="Effort level">
        {supportedLevels.length === 0 ? (
          <span className="jc-inspector-unavailable">This model exposes no effort levels.</span>
        ) : (
          supportedLevels.map((level) => (
            <button
              key={level}
              type="button"
              className="jc-effort-chip"
              data-selected={level === currentLevel}
              disabled={isChanging}
              onClick={() => onSetThinkingLevel(level)}
            >
              {level}
            </button>
          ))
        )}
      </div>
      {settingsState.error ? <Text type="supporting" color="primary" display="block">{settingsState.error}</Text> : null}
    </div>
  );
}

function SettingsDetail({ category, state, settingsState, accountsState, onSelectModel, onSetThinkingLevel, onScanAccounts, onRegisterAccount }: { category: SettingsCategory; state: TaskState; settingsState: RuntimeSettingsState; accountsState: AccountsState; onSelectModel: (provider: string, modelId: string) => void; onSetThinkingLevel: (level: ThinkingLevel) => void; onScanAccounts: () => void; onRegisterAccount: (provider: string, source: string) => void; }) {
  const snapshot = settingsState.snapshot;

  if (category === "accounts") {
    const detected = accountsState.accounts;
    return (
      <div className="jc-settings-detail">
        <h1 className="jc-settings-h1">AI Accounts</h1>
        <p className="jc-settings-sub">Detect AI provider accounts already signed in on this machine and register them with Jarvis. The native host performs the scan — secrets never reach the renderer.</p>
        <div className="jc-settings-card">
          <div className="jc-settings-row">
            <div className="txt">
              <div className="t">Detect system accounts</div>
              <div className="d">
                {accountsState.scannedAt
                  ? `Last scanned ${new Date(accountsState.scannedAt).toLocaleTimeString()}`
                  : "Scans ~/.claude, ~/.codex, gcloud, and other known CLI credential stores."}
              </div>
            </div>
            <div className="ctl">
              <Button label={accountsState.scanning ? "Scanning…" : "Scan now"} variant="primary" onClick={onScanAccounts} isDisabled={accountsState.scanning} />
            </div>
          </div>
        </div>
        <div className="jc-settings-card">
          <div className="jc-settings-group-t">Detected accounts</div>
          {detected.length === 0 ? (
            <p className="jc-settings-group-d">{accountsState.scanning ? "Scanning for local AI accounts…" : "No accounts detected yet. Run a scan to find locally signed-in CLIs."}</p>
          ) : (
            detected.map((acct) => {
              const key = accountKey(acct);
              const busy = accountsState.registering.includes(key);
              return (
                <SettingRow
                  key={key}
                  title={acct.label}
                  description={`${acct.provider} · ${acct.source}${acct.authKind ? ` · ${acct.authKind}` : ""}${acct.credentialPath ? ` · ${acct.credentialPath}` : ""}`}
                  control={
                    acct.registered
                      ? <Badge label="Registered" variant="success" />
                      : <Button label={busy ? "Registering…" : "Register"} variant="secondary" onClick={() => onRegisterAccount(acct.provider, acct.source)} isDisabled={busy} />
                  }
                />
              );
            })
          )}
        </div>
      </div>
    );
  }

  if (category === "diagnostics") {
    const retryPhase = state.runtime.retry.phase;
    const accountsN = accountsState.accounts.length;
    const registeredN = accountsState.accounts.filter((a) => a.registered).length;
    const recentDiag = state.diagnostics.length;
    // Compute a rollup: an issue is a hard red (host down / project unavailable) or a soft warn.
    const issues =
      (state.hostReady ? 0 : 1) +
      (state.project && !state.project.available ? 1 : 0) +
      (state.runtime.status === "failed" ? 1 : 0) +
      (retryPhase === "failed" ? 1 : 0);
    return (
      <div className="jc-settings-detail">
        <h1 className="jc-settings-h1">Diagnostics</h1>
        <p className="jc-settings-sub">A live read-only health check of the host, runtime, and workspace. Updates as the host reports state.</p>
        <div className="jc-settings-card">
          <div className="jc-settings-group-t">
            {issues === 0 ? "All healthy" : `${issues} issue${issues === 1 ? "" : "s"} detected`}
          </div>
          <SettingRow title="Host connection" control={<Badge label={state.hostReady ? "Connected" : "Connecting…"} variant={state.hostReady ? "success" : "warning"} />} />
          <SettingRow title="Renderer contract version" description="The contract version this UI build speaks." control={<Badge label={`v${HOST_CONTRACT_VERSION}`} variant="neutral" />} />
          <SettingRow title="Runtime" control={<Badge label={runtimeLabel(state.runtime.status)} variant={state.runtime.status === "failed" ? "error" : runtimeVariant(state.runtime.status)} />} />
          <SettingRow title="Auto-retry" description={retryPhase === "idle" ? undefined : `phase: ${retryPhase}`} control={<Badge label={state.runtime.retry.autoEnabled === true ? "On" : state.runtime.retry.autoEnabled === false ? "Off" : "Host default"} variant={retryPhase === "failed" ? "error" : "neutral"} />} />
        </div>
        <div className="jc-settings-card">
          <div className="jc-settings-group-t">Workspace</div>
          <SettingRow title="Selected project" control={<Badge label={state.project ? (state.project.available ? "Available" : "Unavailable") : "None"} variant={state.project ? (state.project.available ? "success" : "warning") : "neutral"} />} />
          <SettingRow title="Selected thread" control={<Badge label={state.thread ? (state.thread.title || "Untitled") : "None"} variant="neutral" />} />
          <SettingRow title="AI accounts" description={accountsState.scannedAt ? undefined : "Not scanned yet"} control={<Badge label={`${registeredN}/${accountsN} registered`} variant="neutral" />} />
          <SettingRow title="Recent diagnostics" control={<Badge label={recentDiag} variant={recentDiag > 0 ? "warning" : "neutral"} />} />
        </div>
      </div>
    );
  }

  if (category === "general") {
    return (
      <div className="jc-settings-detail">
        <h1 className="jc-settings-h1">General</h1>
        <p className="jc-settings-sub">Workspace defaults, app setup, and maintenance.</p>
        <div className="jc-settings-card">
          <div className="jc-settings-group-t">Navigation</div>
          <SettingRow title="Restore last thread on launch" description="Reopen the previously selected project and thread when the app starts." control={<Toggle on label="Restore last thread on launch" />} />
        </div>
        <div className="jc-settings-card">
          <div className="jc-settings-group-t">Workspace</div>
          <p className="jc-settings-group-d">Native folder picker owns the path — the renderer never supplies filesystem paths.</p>
          <div className="jc-settings-row full">
            <div className="t">Workspace directory</div>
            <div className="jc-settings-pathrow">
              <input value={state.project?.path ?? ""} placeholder="No workspace selected" readOnly />
              <Button label="Browse" variant="secondary" isDisabled />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (category === "model") {
    return (
      <div className="jc-settings-detail">
        <h1 className="jc-settings-h1">Model &amp; Effort</h1>
        <p className="jc-settings-sub">Affects the active Jarvis session only — no project or global default is stored.</p>
        <div className="jc-settings-card">
          {settingsState.phase === "loading" ? <p className="jc-settings-group-d">Loading…</p> : null}
          <div className="jc-settings-row full">
            <div className="txt"><div className="t">Model &amp; thinking level</div><div className="d">Live — applied to the running session via the CLI.</div></div>
          </div>
          <div className="jc-settings-row full">
            <ModelEffortControl settingsState={settingsState} onSelectModel={onSelectModel} onSetThinkingLevel={onSetThinkingLevel} />
          </div>
          {snapshot ? (
            <SettingRow title="Available models" control={<Badge label={snapshot.availableModels.length} variant="neutral" />} />
          ) : null}
        </div>
      </div>
    );
  }

  if (category === "runtime") {
    return (
      <div className="jc-settings-detail">
        <h1 className="jc-settings-h1">Jarvis Runtime</h1>
        <p className="jc-settings-sub">The native supervisor launches the CLI as <code>jarvis --mode rpc</code> in the selected project.</p>
        <div className="jc-settings-card">
          <SettingRow title="Runtime state" control={<Badge label={runtimeLabel(state.runtime.status)} variant={runtimeVariant(state.runtime.status) === "neutral" ? "neutral" : runtimeVariant(state.runtime.status)} />} />
          <SettingRow title="Auto compaction" description="Managed by the CLI; reflected here when the host reports it." control={<Badge label={snapshot?.autoCompactionEnabled === undefined ? "Host default" : snapshot.autoCompactionEnabled ? "Enabled" : "Disabled"} variant="neutral" />} />
        </div>
      </div>
    );
  }

  if (category === "approval") {
    const policy = state.thread?.approvalPolicy ?? "manual";
    return (
      <div className="jc-settings-detail">
        <h1 className="jc-settings-h1">Approval Policy</h1>
        <p className="jc-settings-sub">Native-owned and thread-scoped. Auto never invents values; Skip declines or cancels.</p>
        <div className="jc-settings-card">
          <SettingRow title="This thread" description="Manual forwards every request · Auto approves only confirmations · Skip declines." control={<Badge label={policy} variant="neutral" />} />
        </div>
      </div>
    );
  }

  if (category === "context") {
    const stats = state.stats;
    const totalTokens = stats ? stats.tokens.input + stats.tokens.output : null;
    return (
      <div className="jc-settings-detail">
        <h1 className="jc-settings-h1">Context</h1>
        <p className="jc-settings-sub">Live session usage and context management. Compaction is CLI-owned.</p>
        <div className="jc-settings-card">
          <div className="jc-settings-group-t">Usage (this session)</div>
          <SettingRow title="Tokens" control={<Badge label={totalTokens ?? "—"} variant="neutral" />} />
          <SettingRow title="Cost" control={<Badge label={stats?.cost != null ? `$${stats.cost}` : "—"} variant="neutral" />} />
          <SettingRow title="Tool calls" control={<Badge label={stats?.toolCalls ?? "—"} variant="neutral" />} />
          <SettingRow title="Messages" control={<Badge label={stats?.totalMessages ?? "—"} variant="neutral" />} />
        </div>
        <div className="jc-settings-card">
          <div className="jc-settings-group-t">Compaction</div>
          <SettingRow title="Auto compaction" description="Managed by the CLI; reflected here when the host reports it." control={<Badge label={snapshot?.autoCompactionEnabled === undefined ? "Host default" : snapshot.autoCompactionEnabled ? "Enabled" : "Disabled"} variant="neutral" />} />
          <div className="jc-settings-row">
            <div className="txt"><div className="t">Compact now</div><div className="d">Manually compact the running session's context.</div></div>
            <div className="ctl"><span className="cap-badge" data-kind="planned">planned</span></div>
          </div>
        </div>
      </div>
    );
  }

  if (category === "appearance") {
    return (
      <div className="jc-settings-detail">
        <h1 className="jc-settings-h1">Appearance</h1>
        <p className="jc-settings-sub">Visual density, theme, and motion. Jarvis uses Astryx neutral tokens under a Jarvis-owned shell.</p>
        <div className="jc-settings-card">
          <div className="jc-settings-group-t">Theme</div>
          <SettingRow title="Color theme" description="Neutral dark is the current baseline." control={<Badge label="Neutral dark" variant="neutral" />} />
        </div>
        <div className="jc-settings-card">
          <div className="jc-settings-group-t">Motion</div>
          <SettingRow title="Reduced motion" description="Minimize streaming and transition animations (honors the OS setting)." control={<Toggle on={false} label="Reduced motion" />} />
        </div>
      </div>
    );
  }

  // Capability categories with no live renderer surface yet — explicit states.
  const entry = SETTINGS_NAV.find((e) => e.id === category)!;
  const notes: Record<string, string> = {
    git: "Native Git status, structured diff, Reviewed markers, and exact-path revert exist in the host contract. The renderer surface is reintegrated one seam at a time and is not live here yet.",
    artifacts: "Bounded, non-executing artifact preview is available in beta. Full Sources & Outputs registry is deferred until a native provenance contract exists.",
    explorer: "Live. The left Explorer lists the project's files via the native ide.tree contract; selecting a file opens it as a top-level editor tab (edit + save via ide.save, run via ide.run). Files are addressed by opaque id — the renderer never holds a path.",
    "worktree-chat": "Read-only worktree topology is live; a Worktree Chat lifecycle needs a typed native association and is planned for a later contract phase.",
    shortcuts: "A customizable keyboard-shortcut map needs a native command registry. Default shortcuts work today; a remappable UI is planned.",
  };
  return (
    <div className="jc-settings-detail">
      <h1 className="jc-settings-h1">{entry.label}</h1>
      {entry.badge ? <p className="jc-settings-sub"><Badge label={entry.badge.label} variant="neutral" /></p> : null}
      <div className="jc-settings-card">
        <div className="jc-settings-row full">
          <Text type="body" as="p" display="block">{notes[category] ?? "Not available in this build."}</Text>
        </div>
      </div>
    </div>
  );
}

function SettingsPage({ state, settingsState, accountsState, onClose, onSelectModel, onSetThinkingLevel, onScanAccounts, onRegisterAccount }: { state: TaskState; settingsState: RuntimeSettingsState; accountsState: AccountsState; onClose: () => void; onRefresh: () => void; onSelectModel: (provider: string, modelId: string) => void; onSetThinkingLevel: (level: ThinkingLevel) => void; onScanAccounts: () => void; onRegisterAccount: (provider: string, source: string) => void; }) {
  const [category, setCategory] = useState<SettingsCategory>("general");
  const [query, setQuery] = useState("");
  const filtered = query
    ? SETTINGS_NAV.filter((entry) => entry.label.toLowerCase().includes(query.toLowerCase()))
    : SETTINGS_NAV;
  const groups = Array.from(new Set(filtered.map((entry) => entry.group)));

  return (
    <div className="jc-settings">
      <aside className="jc-settings-nav" aria-label="Settings categories">
        <button type="button" className="jc-settings-back" onClick={onClose}><span aria-hidden="true">←</span> Back to app</button>
        <div className="jc-settings-search">
          <span aria-hidden="true">⌕</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search settings" aria-label="Search settings" />
          <span className="kbd">⌘F</span>
        </div>
        <div className="jc-settings-navscroll">
          {groups.map((group) => (
            <div key={group}>
              <div className="jc-settings-grouphd">{group}</div>
              {filtered.filter((entry) => entry.group === group).map(({ id, label, Icon, badge }) => (
                <button key={id} type="button" className="jc-settings-item" data-selected={id === category} onClick={() => setCategory(id)}>
                  <Icon size={16} />
                  {label}
                  {badge ? <span className="cap-badge" data-kind={badge.kind}>{badge.label}</span> : null}
                </button>
              ))}
            </div>
          ))}
        </div>
      </aside>
      <SettingsDetail category={category} state={state} settingsState={settingsState} accountsState={accountsState} onSelectModel={onSelectModel} onSetThinkingLevel={onSetThinkingLevel} onScanAccounts={onScanAccounts} onRegisterAccount={onRegisterAccount} />
    </div>
  );
}

function WorktreePage({ state, orchestrationState, onClose, onRefresh }: { state: TaskState; orchestrationState: OrchestrationState; onClose: () => void; onRefresh: () => void }) {
  const worktrees: WorktreeSummary[] = orchestrationState.snapshot?.worktrees ?? [];
  return (
    <div className="jc-route">
      <button type="button" className="jc-route-back" onClick={onClose}><span aria-hidden="true">←</span> Back to conversation</button>
      <Text type="display-3" as="h2" display="block">Worktree context</Text>
      <Text type="body" as="p" display="block">Shows only worktree data returned by the native orchestration capability (read-only).</Text>
      {orchestrationState.status === "loading" ? <Text type="supporting" display="block">Loading worktree context…</Text> : null}
      {orchestrationState.error ? <Text type="body" color="primary" display="block">{orchestrationState.error}</Text> : null}
      {orchestrationState.status !== "ready" && worktrees.length === 0 ? (
        <EmptyState
          title={state.project && state.thread ? "No worktree snapshot yet" : "Select a project and thread"}
          description={state.project && state.thread ? "Refresh to request a snapshot from the host." : "Worktree context is scoped to a selected thread."}
          actions={state.project && state.thread ? <Button label="Refresh worktree context" variant="primary" onClick={onRefresh} /> : undefined}
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
          {worktrees.map((worktree) => (
            <div key={worktree.id} className="jc-tool-card">
              <div className="jc-tool-head"><b>{worktree.displayName}</b>{worktree.runtimeOwnership === "selected" ? <span className="jc-tool-status"><Badge label="Selected" variant="success" /></span> : null}</div>
              <pre className="jc-tool-body">{(worktree.branch ?? "Detached HEAD")} · {worktree.head}
{worktree.path}{worktree.lockedReason ? `\nLocked: ${worktree.lockedReason}` : ""}</pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---- Icon-tab inspector --------------------------------------------------- */
type InspectorMode = "runtime" | "memory" | "harness" | "worktree" | "review" | "source-control";

const INSPECTOR_MODES: Array<{ mode: InspectorMode; label: string; Icon: (p: IconProps) => ReactElement }> = [
  { mode: "runtime", label: "Runtime", Icon: RuntimeIcon },
  { mode: "memory", label: "Memory", Icon: MemoryIcon },
  { mode: "harness", label: "Harness", Icon: HarnessIcon },
  { mode: "worktree", label: "Worktree", Icon: WorktreeIcon },
  { mode: "review", label: "Review", Icon: ReviewIcon },
  { mode: "source-control", label: "Source Control", Icon: SourceControlIcon },
];

function RuntimeMode({
  state,
  onSetRetryAuto,
}: Pick<JarvisWorkspaceProps, "state" | "onSetRetryAuto">) {
  const stats = state.stats;
  const totalTokens = stats ? stats.tokens.input + stats.tokens.output : null;

  return (
    <>
      <div className="jc-stat-grid">
        <div className="jc-stat"><div className="k">Tokens</div><div className="v">{totalTokens ?? "—"}</div></div>
        <div className="jc-stat"><div className="k">Cost</div><div className="v">{stats?.cost != null ? `$${stats.cost}` : "—"}</div></div>
        <div className="jc-stat"><div className="k">Tools</div><div className="v">{stats?.toolCalls ?? "—"}</div></div>
        <div className="jc-stat"><div className="k">Msgs</div><div className="v">{stats?.totalMessages ?? "—"}</div></div>
      </div>

      <div>
        <div className="jc-section-label" style={{ marginBottom: 6 }}>Process</div>
        <div className="jc-kv"><span className="k">state</span><span className="v"><StatusDot variant={runtimeVariant(state.runtime.status)} label={runtimeLabel(state.runtime.status)} /> {runtimeLabel(state.runtime.status)}</span></div>
        {state.runtime.detail ? <div className="jc-kv"><span className="k">detail</span><span className="v">{state.runtime.detail}</span></div> : null}
      </div>

      <div>
        <div className="jc-section-label" style={{ marginBottom: 6 }}>Retry</div>
        <div className="jc-select-row">
          <label className="jc-select">
            <span className="k" style={{ color: "var(--jc-text-secondary)" }}>auto-retry</span>
            <button
              type="button"
              className="jc-toggle"
              role="switch"
              aria-checked={state.runtime.retry.autoEnabled === true}
              aria-label="Auto-retry on failure"
              data-on={state.runtime.retry.autoEnabled === true}
              style={{ marginLeft: "auto" }}
              onClick={() => onSetRetryAuto(state.runtime.retry.autoEnabled !== true)}
            />
          </label>
        </div>
        {state.runtime.retry.phase !== "idle" ? (
          <div className="jc-kv">
            <span className="k">status</span>
            <span className="v">
              <StatusDot variant={state.runtime.retry.phase === "failed" ? "error" : "warning"} label={state.runtime.retry.phase} isPulsing={state.runtime.retry.phase === "waiting"} />
              {state.runtime.retry.phase === "waiting"
                ? `attempt ${state.runtime.retry.attempt}/${state.runtime.retry.maxAttempts} · next in ${Math.round(state.runtime.retry.delayMs / 1000)}s`
                : (state.runtime.retry.finalError ?? state.runtime.retry.errorMessage ?? "failed")}
            </span>
          </div>
        ) : (
          <div className="jc-kv"><span className="k">status</span><span className="v" style={{ color: "var(--jc-text-secondary)" }}>idle</span></div>
        )}
      </div>
    </>
  );
}

function WorktreeMode({ orchestrationState }: Pick<JarvisWorkspaceProps, "orchestrationState">) {
  const worktrees = orchestrationState.snapshot?.worktrees ?? [];
  if (worktrees.length === 0) {
    return <p className="jc-inspector-unavailable">No worktree snapshot loaded. Read-only worktree topology appears when the host returns one.</p>;
  }
  return (
    <div>
      <div className="jc-section-label" style={{ marginBottom: 8 }}>Worktrees ({worktrees.length})</div>
      {worktrees.map((worktree) => (
        <div key={worktree.id} className="jc-wt-row">
          <div className="name">
            {worktree.displayName}
            {worktree.runtimeOwnership === "selected" ? <Badge label="active" variant="success" /> : null}
          </div>
          <div className="meta">{worktree.branch ?? "detached"} · {worktree.head}</div>
          {worktree.lockedReason ? <div className="meta">locked: {worktree.lockedReason}</div> : null}
        </div>
      ))}
    </div>
  );
}

/** Review + Source Control are native-backed reducers that this renderer seam
 * has not yet re-integrated (UI-4/V1.5). Show an explicit unavailable state
 * rather than a fake control — a reducer existing is not integration. */
function UnavailableMode({ title, note }: { title: string; note: string }) {
  return (
    <div className="jc-inspector-unavailable-block">
      <span className="badge">reintegrating</span>
      <Text type="large" as="h3" display="block">{title}</Text>
      <Text type="supporting" display="block">{note}</Text>
    </div>
  );
}

function Inspector({
  state,
  orchestrationState,
  memoryState,
  roleModelsState,
  onSetRetryAuto,
  onRefreshMemory,
  onUpdateMemorySection,
  onRecallMemory,
  onRefreshRoleModels,
  onSetRoleModel,
}: Pick<JarvisWorkspaceProps, "state" | "orchestrationState" | "memoryState" | "roleModelsState" | "onSetRetryAuto" | "onRefreshMemory" | "onUpdateMemorySection" | "onRecallMemory" | "onRefreshRoleModels" | "onSetRoleModel">) {
  const [mode, setMode] = useState<InspectorMode>("runtime");
  const activeLabel = INSPECTOR_MODES.find((m) => m.mode === mode)?.label ?? "Runtime";

  return (
    <aside className="jc-inspector" aria-label="Runtime inspector">
      <div className="jc-inspector-tabs" role="tablist" aria-label="Inspector modes">
        {INSPECTOR_MODES.map(({ mode: m, label, Icon }) => (
          <button
            key={m}
            type="button"
            role="tab"
            className="jc-inspector-tab"
            data-selected={m === mode}
            aria-selected={m === mode}
            aria-label={label}
            onClick={() => setMode(m)}
          >
            <Icon size={17} />
          </button>
        ))}
        <span className="jc-inspector-title">{activeLabel}</span>
      </div>
      <div className="jc-inspector-body" role="tabpanel" aria-label={activeLabel}>
        {mode === "runtime" ? (
          <RuntimeMode state={state} onSetRetryAuto={onSetRetryAuto} />
        ) : null}
        {mode === "memory" ? (
          <MemoryView
            projectId={state.project?.id ?? null}
            memory={memoryState}
            onRefresh={onRefreshMemory}
            onUpdateSection={onUpdateMemorySection}
            onRecall={onRecallMemory}
          />
        ) : null}
        {mode === "harness" ? (
          <HarnessView
            projectId={state.project?.id ?? null}
            threadId={state.thread?.id ?? null}
            roleModels={roleModelsState}
            onRefresh={onRefreshRoleModels}
            onSetModel={onSetRoleModel}
          />
        ) : null}
        {mode === "worktree" ? <WorktreeMode orchestrationState={orchestrationState} /> : null}        {mode === "review" ? (
          <UnavailableMode
            title="Review"
            note="Native Git review (changed files, unified/split diff, Reviewed, revert) is backed by the host contract but not yet wired into this renderer seam. Reintegrated in a later UI phase."
          />
        ) : null}
        {mode === "source-control" ? (
          <UnavailableMode
            title="Source Control"
            note="Bounded Git status and exact-path revert exist natively; the renderer surface is reintegrated one seam at a time and is not live here yet."
          />
        ) : null}
      </div>
    </aside>
  );
}

/* ---- Full-width status bar ------------------------------------------------ */
function StatusBar({ state, orchestrationState }: Pick<JarvisWorkspaceProps, "state" | "orchestrationState">) {
  const hasSession = Boolean(state.project && state.thread);
  const branch = orchestrationState.snapshot?.worktrees?.[0]?.branch;
  return (
    <div className="jc-statusbar" role="status">
      <span className="grp"><RuntimeIcon size={13} /></span>
      <span className="grp">
        <StatusDot variant={hasSession ? runtimeVariant(state.runtime.status) : "neutral"} label={hasSession ? runtimeLabel(state.runtime.status) : "No session"} isPulsing={state.runtime.status === "busy"} />
        {hasSession ? runtimeLabel(state.runtime.status) : "No session"}
      </span>
      <span className="grp">{state.hostReady ? "Host connected" : "Connecting…"}</span>
      <span className="right">
        {branch ? <span className="grp">⎇ {branch}</span> : null}
        {state.project ? <span className="grp">{state.project.name}</span> : null}
      </span>
    </div>
  );
}

/* ---- Shell --------------------------------------------------------------- */
export function JarvisWorkspace(props: JarvisWorkspaceProps) {
  const {
    state,
    settingsState,
    orchestrationState,
    accountsState,
    route,
    composerValue,
    commandIssue,
    onComposerChange,
    onSubmitPrompt,
    onChooseProject,
    onSelectProject,
    onSelectThread,
    onCreateThread,
    onStartRuntime,
    onAbortRuntime,
    onRespondToExtension,
    onOpenSettings,
    onCloseSettings,
    onRefreshSettings,
    onRefreshWorktree,
    onSelectModel,
    onSetThinkingLevel,
    onSetRetryAuto,
    onSetApprovalPolicy,
    onScanAccounts,
    onRegisterAccount,
    memoryState,
    onRefreshMemory,
    onUpdateMemorySection,
    onRecallMemory,
    roleModelsState,
    onRefreshRoleModels,
    onSetRoleModel,
    attachmentsState,
    onPickAttachments,
    onRemoveAttachment,
    ideState,
    onRefreshIdeTree,
    onOpenIdeFile,
    onSaveIdeFile,
    onRunIdeFile,
    browserState,
    onOpenBrowser,
    onNavigateBrowser,
    onBrowserBack,
    onBrowserForward,
    onReloadBrowser,
    onOpenExternal,
  } = props;

  const hasSession = Boolean(state.project && state.thread);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);
  const inspectorEligible = route === "conversation" && hasSession;
  const showInspector = inspectorEligible && !inspectorCollapsed;

  // Renderer-local workspace tabs (Orca unified-tab mechanism, single group).
  // The agent conversation is projected as an `agent` tab; host threads remain
  // the source of truth and are synced into the tab group below.
  const [tabGroup, dispatchTabs] = useReducer(workspaceTabsReducer, undefined, createInitialTabGroup);
  const projectId = state.project?.id ?? null;
  const projectThreads = projectId ? state.threads.filter((t) => t.projectId === projectId) : [];
  const runningThreadIds = new Set(projectThreads.filter((t) => t.status === "running").map((t) => t.id));

  useEffect(() => {
    // Open a tab for each thread that lacks one.
    for (const thread of projectThreads) {
      if (!tabGroup.tabs[thread.id]) {
        dispatchTabs({
          type: "open",
          tab: { id: thread.id, entityId: thread.id, contentType: "agent", label: thread.title || "Untitled thread", viewMode: "chat" },
          activate: thread.id === state.thread?.id,
        });
      }
    }
    // Close tabs whose thread vanished (agent tabs only; editor/view tabs are local).
    for (const id of tabGroup.tabOrder) {
      const tab = tabGroup.tabs[id];
      if (tab?.contentType === "agent" && !projectThreads.some((t) => t.id === id)) {
        dispatchTabs({ type: "close", tabId: id });
      }
    }
    // Keep the active tab in sync with the host-selected thread.
    if (state.thread && tabGroup.tabs[state.thread.id] && tabGroup.activeTabId !== state.thread.id) {
      dispatchTabs({ type: "activate", tabId: state.thread.id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.threads, state.thread?.id, projectId]);

  const tabs = orderedTabs(tabGroup);
  const activeTab = tabGroup.activeTabId ? tabGroup.tabs[tabGroup.activeTabId] : null;
  const agentViewMode: TabViewMode = activeTab?.contentType === "agent" ? (activeTab.viewMode ?? "chat") : "chat";
  const onActivateTab = (tab: WorkspaceTab) => {
    if (tab.contentType === "agent") {
      const thread = projectThreads.find((t) => t.id === tab.entityId);
      if (thread) { onSelectThread(thread); return; }
    }
    dispatchTabs({ type: "activate", tabId: tab.id });
  };
  const onCloseTab = (tab: WorkspaceTab) => dispatchTabs({ type: "close", tabId: tab.id });
  const onToggleViewMode = () => {
    if (activeTab?.contentType === "agent") dispatchTabs({ type: "toggleViewMode", tabId: activeTab.id });
  };
  const openIde = () => {
    dispatchTabs({
      type: "open",
      tab: { id: "ide", entityId: "ide", contentType: "editor", label: "IDE" },
    });
  };
  const openBrowserTab = () => {
    const id = `browser:${Date.now()}`;
    dispatchTabs({
      type: "open",
      tab: { id, entityId: "about:blank", contentType: "browser", label: "Browser" },
    });
  };
  const [browserBindings, setBrowserBindings] = useState<Record<string, string>>({});
  useEffect(() => {
    // Assign each unbound reported native tab id to an unbound browser tab.
    const browserTabIds = tabs.filter((t) => t.contentType === "browser").map((t) => t.id);
    const bound = new Set(Object.values(browserBindings));
    const freeNative = Object.keys(browserState.pages).filter((id) => !bound.has(id));
    const unboundTabs = browserTabIds.filter((tid) => !browserBindings[tid]);
    if (freeNative.length === 0 || unboundTabs.length === 0) return;
    setBrowserBindings((prev) => {
      const next = { ...prev };
      const free = [...freeNative];
      for (const tid of unboundTabs) {
        const nat = free.shift();
        if (!nat) break;
        next[tid] = nat;
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [browserState.pages, tabGroup.tabOrder]);
  const [railView, setRailView] = useState<RailView>("explorer");
  const onOpenFileTab = (nodeId: string, name: string, preview: boolean) => {
    dispatchTabs({
      type: "open",
      tab: { id: `editor:${nodeId}`, entityId: nodeId, contentType: "editor", label: name, isPreview: preview },
    });
  };

  let center;
  if (route === "worktree") {
    center = <WorktreePage state={state} orchestrationState={orchestrationState} onClose={onCloseSettings} onRefresh={onRefreshWorktree} />;
  } else if (activeTab?.contentType === "editor") {
    center = (
      <IdeView
        projectId={state.project?.id ?? null}
        threadId={state.thread?.id ?? null}
        activeNodeId={activeTab.entityId === "ide" ? null : activeTab.entityId}
        ide={ideState}
        onOpenFile={onOpenIdeFile}
        onSaveFile={onSaveIdeFile}
        onRunFile={onRunIdeFile}
      />
    );
  } else if (activeTab?.contentType === "browser") {
    // Bind this workspace tab to a native browser tab id: the newest reported
    // page not already bound to another browser tab becomes this tab's.
    const boundElsewhere = new Set(Object.values(browserBindings).filter((id) => id !== browserBindings[activeTab.id]));
    const myTabId =
      browserBindings[activeTab.id] ??
      Object.keys(browserState.pages).find((id) => !boundElsewhere.has(id)) ??
      null;
    center = (
      <BrowserView
        tabId={myTabId}
        initialUrl={activeTab.entityId}
        browser={browserState}
        onOpen={(url) => onOpenBrowser(url)}
        onNavigate={onNavigateBrowser}
        onBack={onBrowserBack}
        onForward={onBrowserForward}
        onReload={onReloadBrowser}
        onOpenExternal={onOpenExternal}
      />
    );
  } else {
    center = (
      <ConversationPage
        state={state}
        composerValue={composerValue}
        commandIssue={commandIssue}
        viewMode={agentViewMode}
        onToggleViewMode={onToggleViewMode}
        settingsState={settingsState}
        onSelectModel={onSelectModel}
        onSetThinkingLevel={onSetThinkingLevel}
        onSetApprovalPolicy={onSetApprovalPolicy}
        onComposerChange={onComposerChange}
        onSubmitPrompt={onSubmitPrompt}
        onChooseProject={onChooseProject}
        onSelectProject={onSelectProject}
        onCreateThread={onCreateThread}        onStartRuntime={onStartRuntime}
        onAbortRuntime={onAbortRuntime}
        onRespondToExtension={onRespondToExtension}
        attachmentsState={attachmentsState}
        onPickAttachments={onPickAttachments}
        onRemoveAttachment={onRemoveAttachment}
      />
    );
  }

  return (
    <div className="jc-workspace">
      {route === "settings" ? (
        <div className="jc-fullscreen-settings">
          <SettingsPage state={state} settingsState={settingsState} accountsState={accountsState} onClose={onCloseSettings} onRefresh={onRefreshSettings} onSelectModel={onSelectModel} onSetThinkingLevel={onSetThinkingLevel} onScanAccounts={onScanAccounts} onRegisterAccount={onRegisterAccount} />
        </div>
      ) : (
        <>
          <TabStrip
            tabs={tabs}
            activeTabId={tabGroup.activeTabId}
            runningThreadIds={runningThreadIds}
            onActivate={onActivateTab}
            onClose={onCloseTab}
            onCreate={onCreateThread}
            onOpenIde={openIde}
            onOpenBrowserTab={openBrowserTab}
            onPin={(tab) => dispatchTabs({ type: "pin", tabId: tab.id })}
            onUnpin={(tab) => dispatchTabs({ type: "unpin", tabId: tab.id })}
            onCloseOthers={(tab) => dispatchTabs({ type: "closeOthers", tabId: tab.id })}
            onCloseRight={(tab) => dispatchTabs({ type: "closeToRight", tabId: tab.id })}
            canCreate={Boolean(state.project)}
            railCollapsed={railCollapsed}
            onToggleRail={() => setRailCollapsed((v) => !v)}
            inspectorEligible={inspectorEligible}
            inspectorCollapsed={inspectorCollapsed}
            onToggleInspector={() => setInspectorCollapsed((v) => !v)}
          />
          <div className="jc-body" data-rail={railCollapsed ? "collapsed" : "expanded"} data-inspector={showInspector ? "expanded" : "collapsed"}>
            <Rail
              state={state}
              ideState={ideState}
              railView={railView}
              onSetRailView={setRailView}
              onChooseProject={onChooseProject}
              onSelectProject={onSelectProject}
              onSelectThread={onSelectThread}
              onCreateThread={onCreateThread}
              onOpenSettings={onOpenSettings}
              onRefreshIdeTree={onRefreshIdeTree}
              onOpenFileTab={onOpenFileTab}
            />
            <main className="jc-center">
              {route === "conversation"
                ? center
                : <div style={{ flex: 1, minHeight: 0, overflow: "auto" }}>{center}</div>}
            </main>
            {showInspector ? (
              <Inspector
                state={state}
                orchestrationState={orchestrationState}
                memoryState={memoryState}
                onSetRetryAuto={onSetRetryAuto}
                onRefreshMemory={onRefreshMemory}
                onUpdateMemorySection={onUpdateMemorySection}
                onRecallMemory={onRecallMemory}
                roleModelsState={roleModelsState}
                onRefreshRoleModels={onRefreshRoleModels}
                onSetRoleModel={onSetRoleModel}
              />
            ) : null}
          </div>
          <StatusBar state={state} orchestrationState={orchestrationState} />
        </>
      )}
    </div>
  );
}
