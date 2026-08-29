import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { JarvisWorkspace, type JarvisWorkspaceProps } from "./JarvisWorkspace";
import type { ThinkingLevel } from "../contracts/host-contract";
import { JarvisTheme } from "../design-system";
import { createInitialTaskState } from "../features/task/task-reducer";
import { createInitialRuntimeSettingsState } from "../features/runtime-settings/runtime-settings-state";
import { createInitialOrchestrationState } from "../features/orchestration/orchestration-state";
import { createInitialAccountsState } from "../features/accounts/accounts-state";
import { createInitialMemoryState } from "../features/memory/memory-state";
import { createInitialRoleModelsState } from "../features/role-models/role-models-state";
import { createInitialAttachmentsState } from "../features/attachments/attachments-state";
import { createInitialIdeState } from "../features/ide/ide-state";
import { createInitialBrowserState } from "../features/browser/browser-state";

function noop() {}

function baseProps(overrides: Partial<JarvisWorkspaceProps> = {}): JarvisWorkspaceProps {
  return {
    state: createInitialTaskState(),
    settingsState: createInitialRuntimeSettingsState(),
    orchestrationState: createInitialOrchestrationState(),
    accountsState: createInitialAccountsState(),
    route: "conversation",
    composerValue: "",
    commandIssue: null,
    onComposerChange: noop,
    onSubmitPrompt: noop,
    onChooseProject: noop,
    onSelectProject: noop,
    onSelectThread: noop,
    onOpenConversation: noop,
    onCreateThread: noop,
    onStartRuntime: noop,
    onStopRuntime: noop,
    onAbortRuntime: noop,
    onRespondToExtension: noop,
    onOpenSettings: noop,
    onCloseSettings: noop,
    onOpenWorktree: noop,
    onRefreshSettings: noop,
    onRefreshWorktree: noop,
    onSelectModel: noop,
    onSetThinkingLevel: noop,
    onSetRetryAuto: noop,
    onSetApprovalPolicy: noop,
    onScanAccounts: noop,
    onRegisterAccount: noop,
    memoryState: createInitialMemoryState(),
    onRefreshMemory: noop,
    onUpdateMemorySection: noop,
    onRecallMemory: noop,
    roleModelsState: createInitialRoleModelsState(),
    onRefreshRoleModels: noop,
    onSetRoleModel: noop,
    attachmentsState: createInitialAttachmentsState(),
    onPickAttachments: noop,
    onRemoveAttachment: noop,
    ideState: createInitialIdeState(),
    onRefreshIdeTree: noop,
    onOpenIdeFile: noop,
    onCloseIdeFile: noop,
    onSaveIdeFile: noop,
    onRunIdeFile: noop,
    browserState: createInitialBrowserState(),
    onOpenBrowser: noop,
    onNavigateBrowser: noop,
    onBrowserBack: noop,
    onBrowserForward: noop,
    onReloadBrowser: noop,
    onOpenExternal: noop,
    ...overrides,
  };
}

function renderShell(props: JarvisWorkspaceProps) {
  return render(
    <JarvisTheme>
      <JarvisWorkspace {...props} />
    </JarvisTheme>,
  );
}

describe("JarvisWorkspace shell (UI-1)", () => {
  it("renders the tab strip, brand, command entry, and full-width status bar", () => {
    const { container, getByLabelText } = renderShell(baseProps());
    expect(container.querySelector(".jc-tabstrip")).not.toBeNull();
    expect(container.querySelector(".jc-statusbar")).not.toBeNull();
    expect(getByLabelText("Open command palette")).toBeTruthy();
  });

  it("uses no emoji glyphs in the navigation chrome (icons are SVG)", () => {
    const { container } = renderShell(baseProps());
    const chrome = container.querySelector(".jc-tabstrip")!.textContent ?? "";
    // Emoji live outside the BMP or in symbol ranges; the brand/command labels must be plain text + SVG.
    expect(/\p{Extended_Pictographic}/u.test(chrome)).toBe(false);
    expect(container.querySelectorAll(".jc-tabstrip svg").length).toBeGreaterThan(0);
  });

  it("shows the no-project empty state and fires onChooseProject", () => {
    const onChooseProject = vi.fn();
    const { getByText } = renderShell(baseProps({ onChooseProject }));
    const addBtn = getByText("Add workspace");
    addBtn.click();
    expect(onChooseProject).toHaveBeenCalledOnce();
  });

  it("hides the inspector when there is no active session", () => {
    const { container } = renderShell(baseProps());
    expect(container.querySelector(".jc-inspector")).toBeNull();
    expect(container.querySelector(".jc-body")?.getAttribute("data-inspector")).toBe("collapsed");
  });

  it("gates the effort selector to the current model's supportedThinkingLevels", () => {
    const state = createInitialTaskState();
    const project = { id: "p1", name: "demo", path: "/tmp/demo", available: true, lastOpenedAt: 0 };
    const thread = {
      id: "t1",
      projectId: "p1",
      title: "T",
      status: "idle" as const,
      approvalPolicy: "manual" as const,
      createdAt: 0,
      updatedAt: 0,
    };
    const activeState = {
      ...state,
      hostReady: true,
      projects: [project],
      threads: [thread],
      project,
      thread,
      runtime: { ...state.runtime, status: "ready" as const },
    };
    const settingsState = {
      ...createInitialRuntimeSettingsState(),
      phase: "ready" as const,
      snapshot: {
        currentModel: { provider: "openai", id: "gpt-5.6", name: "gpt-5.6", reasoning: true },
        thinkingLevel: "low" as const,
        availableModels: [
          {
            provider: "openai",
            id: "gpt-5.6",
            name: "gpt-5.6",
            reasoning: true,
            supportedThinkingLevels: ["low", "high"] as ThinkingLevel[],
          },
        ],
      },
    };
    const onSetThinkingLevel = vi.fn();
    const { container } = renderShell(
      baseProps({ state: activeState, settingsState, onSetThinkingLevel }),
    );
    // Model/effort live in the composer model pill popover; open it, then drill
    // into the Effort sub-view.
    const toolbar = container.querySelector(".jc-composer-toolbar") as HTMLElement;
    expect(toolbar).not.toBeNull();
    const modelPill = toolbar.querySelector(".jc-ct-pill") as HTMLElement;
    expect(modelPill).toBeTruthy();
    fireEvent.click(modelPill);
    const effortRow = Array.from(document.querySelectorAll(".jc-ct-row")).find(
      (b) => b.textContent?.startsWith("Effort"),
    ) as HTMLElement;
    expect(effortRow).toBeTruthy();
    fireEvent.click(effortRow);
    const options = Array.from(document.querySelectorAll('[role="menuitemradio"]')).map((c) => (c.textContent || "").replace(/[✓\s]+$/, "").trim());
    expect(options).toContain("Low");
    expect(options).toContain("High");
    expect(options).not.toContain("Ultra");
    const highOpt = Array.from(document.querySelectorAll('[role="menuitemradio"]')).find((c) => (c.textContent || "").trim().startsWith("High")) as HTMLElement;
    fireEvent.click(highOpt);
    expect(onSetThinkingLevel).toHaveBeenCalledWith("high");
  });

  it("switches inspector modes when an icon-tab is clicked", () => {
    const state = createInitialTaskState();
    const project = { id: "p1", name: "demo", path: "/tmp/demo", available: true, lastOpenedAt: 0 };
    const thread = {
      id: "t1", projectId: "p1", title: "T", status: "idle" as const,
      approvalPolicy: "manual" as const, createdAt: 0, updatedAt: 0,
    };
    const activeState = {
      ...state, hostReady: true, projects: [project], threads: [thread],
      project, thread, runtime: { ...state.runtime, status: "ready" as const },
    };
    const { getByRole, getByText, queryByText } = renderShell(baseProps({ state: activeState }));
    // Runtime is the default mode
    expect(getByText("Runtime")).toBeTruthy();
    // Review's unavailable note is not shown until its tab is selected
    expect(queryByText(/Native Git review/)).toBeNull();
    fireEvent.click(getByRole("tab", { name: "Review" }));
    expect(getByText(/Native Git review/)).toBeTruthy();
  });

  it("renders the Orca-style settings screen with categories, badges, and search", () => {
    const onCloseSettings = vi.fn();
    const { getByText, getAllByText, getByLabelText, getByRole, queryByText } = renderShell(
      baseProps({ route: "settings", onCloseSettings }),
    );
    // Back to app
    fireEvent.click(getByText("Back to app"));
    expect(onCloseSettings).toHaveBeenCalledOnce();
    // Category groups + capability badges (honoring the no-fake-capability rule)
    expect(getByText("Capabilities")).toBeTruthy();
    expect(getByText("beta")).toBeTruthy();
    expect(getAllByText("planned").length).toBeGreaterThanOrEqual(1);
    // Switch to the Explorer category → now-live note (ide.tree contract exists)
    fireEvent.click(getByText("Explorer & Files"));
    expect(getByText(/opens it as a top-level editor tab/)).toBeTruthy();
    // Search filters the nav
    fireEvent.change(getByLabelText("Search settings"), { target: { value: "approval" } });
    expect(getByRole("button", { name: /Approval Policy/ })).toBeTruthy();
    expect(queryByText("Git & Source Control")).toBeNull();
  });
});
