import { describe, expect, it } from "vitest";
import { HOST_CONTRACT_VERSION } from "./host-contract";
import { parseHostCommand, parseHostEvent } from "./validators";

const project = {
  id: "project-1",
  path: "/tmp/project",
  name: "Project",
  available: true,
  lastOpenedAt: 1_720_000_000_000,
};

const thread = {
  id: "thread-1",
  projectId: project.id,
  title: "Inspect persistence",
  sessionId: "session-1",
  sessionPath: "/tmp/session.jsonl",
  approvalPolicy: "manual",
  status: "idle",
  recovery: {
    state: "interrupted",
    reason: "app-terminated",
    updatedAt: 1_720_000_000_050,
  },
  createdAt: 1_720_000_000_000,
  updatedAt: 1_720_000_000_100,
};

describe("Host Contract v14 validators", () => {
  it("accepts scoped steering queue mode changes and rejects invalid modes", () => {
    expect(parseHostCommand({
      id: "cmd-steering-mode",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.queue.setSteeringMode",
      projectId: project.id,
      threadId: thread.id,
      mode: "one-at-a-time",
    })).toEqual({
      id: "cmd-steering-mode",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.queue.setSteeringMode",
      projectId: project.id,
      threadId: thread.id,
      mode: "one-at-a-time",
    });
    expect(parseHostCommand({
      id: "cmd-steering-unscoped",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.queue.setSteeringMode",
      projectId: project.id,
      mode: "all",
    })).toBeNull();
    expect(parseHostCommand({
      id: "cmd-steering-invalid-mode",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.queue.setSteeringMode",
      projectId: project.id,
      threadId: thread.id,
      mode: "invalid",
    })).toBeNull();
  });

  it("accepts scoped retry controls and rejects unscoped or malformed variants", () => {
    expect(parseHostCommand({
      id: "cmd-retry-enable",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.retry.setAuto",
      projectId: project.id,
      threadId: thread.id,
      enabled: true,
    })).toEqual({
      id: "cmd-retry-enable",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.retry.setAuto",
      projectId: project.id,
      threadId: thread.id,
      enabled: true,
    });
    expect(parseHostCommand({
      id: "cmd-retry-abort",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.retry.abort",
      projectId: project.id,
      threadId: thread.id,
    })).toEqual({
      id: "cmd-retry-abort",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.retry.abort",
      projectId: project.id,
      threadId: thread.id,
    });
    expect(parseHostCommand({
      id: "cmd-retry-unscoped",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.retry.abort",
      projectId: project.id,
    })).toBeNull();
    expect(parseHostCommand({
      id: "cmd-retry-invalid-enabled",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.retry.setAuto",
      projectId: project.id,
      threadId: thread.id,
      enabled: "yes",
    })).toBeNull();
  });

  it("accepts a scoped normalized retry event and rejects invalid retry state", () => {
    const event = {
      type: "runtime.retry",
      projectPath: project.path,
      threadId: thread.id,
      autoEnabled: true,
      phase: "waiting",
      attempt: 1,
      maxAttempts: 3,
      delayMs: 2000,
      errorMessage: "Provider overloaded",
      finalError: null,
    };
    expect(parseHostEvent(event)).toEqual(event);
    expect(parseHostEvent({ ...event, attempt: -1 })).toBeNull();
    expect(parseHostEvent({ ...event, phase: "running" })).toBeNull();
    expect(parseHostEvent({ ...event, autoEnabled: "yes" })).toBeNull();
  });

  it("accepts bounded prompt delivery and rejects unsupported values", () => {
    expect(HOST_CONTRACT_VERSION).toBe(14);
    for (const delivery of [undefined, "followUp", "steer"] as const) {
      const command = {
        id: `cmd-prompt-${delivery ?? "immediate"}`,
        contractVersion: HOST_CONTRACT_VERSION,
        type: "runtime.prompt",
        text: "Guide the current run",
        ...(delivery ? { delivery } : {}),
      };
      expect(parseHostCommand(command)).toEqual(command);
    }
    expect(parseHostCommand({
      id: "cmd-prompt-invalid",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.prompt",
      text: "Guide the current run",
      delivery: "interrupt",
    })).toBeNull();
  });

  it("accepts the complete thinking-level set and runtime maintenance commands", () => {
    const settingsEvent = {
      type: "runtime.settings",
      projectPath: project.path,
      threadId: thread.id,
      thinkingLevel: "ultra",
      currentModel: {
        provider: "openai",
        id: "gpt-5",
        name: "GPT-5",
        reasoning: true,
      },
      availableModels: [{
        provider: "openai",
        id: "gpt-5",
        name: "GPT-5",
        reasoning: true,
        supportedThinkingLevels: ["xhigh", "max", "ultra"],
      }],
      autoCompactionEnabled: true,
    };
    expect(parseHostEvent(settingsEvent)).toEqual(settingsEvent);

    expect(parseHostCommand({
      id: "cmd-compact",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.compact",
      projectId: project.id,
      threadId: thread.id,
      customInstructions: "Keep the important context",
    })).toMatchObject({ type: "runtime.compact", customInstructions: "Keep the important context" });
    expect(parseHostCommand({
      id: "cmd-bash",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.bash",
      projectId: project.id,
      threadId: thread.id,
      command: "pwd",
    })).toMatchObject({ type: "runtime.bash", command: "pwd" });
    expect(parseHostCommand({
      id: "cmd-bash-abort",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.bash.abort",
      projectId: project.id,
      threadId: thread.id,
    })).toMatchObject({ type: "runtime.bash.abort" });
    expect(parseHostCommand({
      id: "cmd-compaction-auto",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.compaction.setAuto",
      projectId: project.id,
      threadId: thread.id,
      enabled: false,
    })).toMatchObject({ type: "runtime.compaction.setAuto", enabled: false });
  });

  it("accepts a host ready event for the Windows platform", () => {
    expect(parseHostEvent({
      type: "host.ready",
      contractVersion: HOST_CONTRACT_VERSION,
      platform: "windows",
    })).toEqual({
      type: "host.ready",
      contractVersion: HOST_CONTRACT_VERSION,
      platform: "windows",
    });
  });

  it("accepts the scoped fork-message index command and event", () => {
    const command = {
      id: "cmd-fork-messages",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.forkMessages",
      projectId: project.id,
      threadId: thread.id,
    };
    expect(parseHostCommand(command)).toEqual(command);

    const event = {
      type: "runtime.forkMessages",
      projectPath: project.path,
      threadId: thread.id,
      messages: [{ entryId: "entry-1", text: "Inspect the app" }],
    };
    expect(parseHostEvent(event)).toEqual(event);
    expect(parseHostEvent({ ...event, messages: [{ entryId: "", text: "Inspect the app" }] })).toBeNull();
    expect(parseHostEvent({ ...event, threadId: "" })).toBeNull();
  });

  it("accepts a thread-scoped runtime start command", () => {
    expect(
      parseHostCommand({
        id: "cmd-1",
        contractVersion: HOST_CONTRACT_VERSION,
        type: "runtime.start",
        projectPath: project.path,
        threadId: thread.id,
      }),
    ).toEqual({
      id: "cmd-1",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.start",
      projectPath: project.path,
      threadId: thread.id,
    });
  });

  it("accepts a scoped runtime log export command without renderer-provided paths", () => {
    expect(parseHostCommand({
      id: "cmd-log-export",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.exportLog",
      projectId: project.id,
      threadId: thread.id,
    })).toEqual({
      id: "cmd-log-export",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.exportLog",
      projectId: project.id,
      threadId: thread.id,
    });
    expect(parseHostCommand({
      id: "cmd-log-export-invalid",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.exportLog",
      projectId: project.id,
    })).toBeNull();
  });

  it("accepts a scoped approval policy command and rejects invalid policies", () => {
    expect(parseHostCommand({
      id: "cmd-policy",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "thread.setApprovalPolicy",
      projectId: project.id,
      threadId: thread.id,
      policy: "auto",
    })).toMatchObject({ type: "thread.setApprovalPolicy", policy: "auto" });
    expect(parseHostCommand({
      id: "cmd-policy-invalid",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "thread.setApprovalPolicy",
      projectId: project.id,
      threadId: thread.id,
      policy: "always",
    })).toBeNull();
    expect(parseHostCommand({
      id: "cmd-policy-missing",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "thread.setApprovalPolicy",
      projectId: project.id,
      threadId: thread.id,
    })).toBeNull();
  });

  it("accepts scoped orchestration refresh and snapshots and rejects malformed worktree payloads", () => {
    expect(parseHostCommand({
      id: "cmd-orchestration-refresh",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "orchestration.refresh",
      projectId: project.id,
      threadId: thread.id,
    })).toMatchObject({ type: "orchestration.refresh", projectId: project.id, threadId: thread.id });

    const worktree = {
      id: "wt-main",
      path: "/tmp/project",
      displayName: "project",
      head: "0123456789abcdef0123456789abcdef01234567",
      branch: "main",
      isDetached: false,
      isBare: false,
      isCurrentProject: true,
      runtimeOwnership: "selected",
      runtimeThreadId: thread.id,
      lockedReason: null,
      prunableReason: null,
    };
    const event = {
      type: "orchestration.snapshot",
      projectId: project.id,
      threadId: thread.id,
      generatedAt: 1_720_000_000_300,
      worktrees: [worktree],
    };
    expect(parseHostEvent(event)).toEqual(event);
    expect(parseHostEvent({ ...event, worktrees: [{ ...worktree, head: "not-a-head" }] })).toBeNull();
    expect(parseHostEvent({ ...event, worktrees: [{ ...worktree, runtimeOwnership: "selected", runtimeThreadId: null }] })).toBeNull();
    expect(parseHostEvent({ ...event, worktrees: [{ ...worktree, runtimeOwnership: "none", runtimeThreadId: thread.id }] })).toBeNull();
    expect(parseHostEvent({ ...event, worktrees: [{ ...worktree, lockedReason: "x".repeat(201) }] })).toBeNull();
  });

  it("accepts a workspace snapshot with interrupted recovery metadata and rejects malformed recovery payloads", () => {
    const event = {
      type: "workspace.snapshot",
      projects: [project],
      threads: [thread],
      selectedProjectId: project.id,
      selectedThreadId: thread.id,
    };
    expect(parseHostEvent(event)).toEqual(event);
    expect(parseHostEvent({
      ...event,
      threads: [{ ...thread, recovery: { ...thread.recovery, state: "ready" as unknown as "interrupted" } }],
    })).toBeNull();
    expect(parseHostEvent({
      ...event,
      threads: [{ ...thread, recovery: { ...thread.recovery, reason: "manual-restart" as unknown as typeof thread.recovery.reason } }],
    })).toBeNull();
    expect(parseHostEvent({
      ...event,
      threads: [{ ...thread, recovery: { ...thread.recovery, updatedAt: "later" as unknown as number } }],
    })).toBeNull();
  });

  it("accepts scoped runtime settings commands and rejects malformed settings payloads", () => {
    expect(parseHostCommand({
      id: "cmd-settings-refresh",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.settings.refresh",
      projectId: project.id,
      threadId: thread.id,
    })).toMatchObject({ type: "runtime.settings.refresh", projectId: project.id, threadId: thread.id });
    expect(parseHostCommand({
      id: "cmd-settings-cycle-thinking",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.settings.cycleThinkingLevel",
      projectId: project.id,
      threadId: thread.id,
    })).toMatchObject({ type: "runtime.settings.cycleThinkingLevel", projectId: project.id, threadId: thread.id });
    expect(parseHostCommand({
      id: "cmd-settings-model",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.settings.setModel",
      projectId: project.id,
      threadId: thread.id,
      provider: "anthropic",
      modelId: "claude-opus-4-1",
    })).toMatchObject({ type: "runtime.settings.setModel", provider: "anthropic", modelId: "claude-opus-4-1" });
    expect(parseHostCommand({
      id: "cmd-settings-effort",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.settings.setThinkingLevel",
      projectId: project.id,
      threadId: thread.id,
      level: "high",
    })).toMatchObject({ type: "runtime.settings.setThinkingLevel", level: "high" });
    expect(parseHostCommand({
      id: "cmd-settings-blank-model",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.settings.setModel",
      projectId: project.id,
      threadId: thread.id,
      provider: " ",
      modelId: "claude-opus-4-1",
    })).toBeNull();
    expect(parseHostCommand({
      id: "cmd-settings-invalid-effort",
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.settings.setThinkingLevel",
      projectId: project.id,
      threadId: thread.id,
      level: "extreme",
    })).toBeNull();

    const settingsEvent = {
      type: "runtime.settings",
      projectPath: project.path,
      threadId: thread.id,
      currentModel: { provider: "anthropic", id: "claude-opus-4-1", name: "Claude Opus", reasoning: true },
      thinkingLevel: "high",
      availableModels: [{
        provider: "anthropic",
        id: "claude-opus-4-1",
        name: "Claude Opus",
        reasoning: true,
        supportedThinkingLevels: ["off", "low", "high"],
      }],
    };
    expect(parseHostEvent(settingsEvent)).toEqual(settingsEvent);
    expect(parseHostEvent({
      ...settingsEvent,
      availableModels: [...settingsEvent.availableModels, settingsEvent.availableModels[0]],
    })).toBeNull();
    expect(parseHostEvent({
      ...settingsEvent,
      thinkingLevel: "extreme",
    })).toBeNull();
    expect(parseHostEvent({
      ...settingsEvent,
      availableModels: [{
        ...settingsEvent.availableModels[0],
        supportedThinkingLevels: ["high", "high"],
      }],
    })).toBeNull();
    expect(parseHostEvent({
      ...settingsEvent,
      currentModel: { ...settingsEvent.currentModel, name: "x".repeat(201) },
    })).toBeNull();
    expect(parseHostEvent({
      ...settingsEvent,
      availableModels: Array.from({ length: 257 }, (_, index) => ({
        ...settingsEvent.availableModels[0],
        id: `model-${index}`,
      })),
    })).toBeNull();
  });

  it("accepts project library, thread navigation, and scoped review commands", () => {
    expect(parseHostCommand({ id: "cmd-2", contractVersion: HOST_CONTRACT_VERSION, type: "project.select", projectId: project.id }))
      .toMatchObject({ type: "project.select", projectId: project.id });
    expect(parseHostCommand({ id: "cmd-3", contractVersion: HOST_CONTRACT_VERSION, type: "project.remove", projectId: project.id }))
      .toMatchObject({ type: "project.remove", projectId: project.id });
    expect(parseHostCommand({ id: "cmd-4", contractVersion: HOST_CONTRACT_VERSION, type: "thread.create", projectId: project.id }))
      .toMatchObject({ type: "thread.create", projectId: project.id });
    expect(parseHostCommand({ id: "cmd-5", contractVersion: HOST_CONTRACT_VERSION, type: "thread.select", threadId: thread.id }))
      .toMatchObject({ type: "thread.select", threadId: thread.id });
    expect(parseHostCommand({ id: "cmd-6", contractVersion: HOST_CONTRACT_VERSION, type: "review.refresh", projectId: project.id }))
      .toMatchObject({ type: "review.refresh", projectId: project.id });
    expect(parseHostCommand({ id: "cmd-7", contractVersion: HOST_CONTRACT_VERSION, type: "review.revert", projectId: project.id, path: "src/App.tsx" }))
      .toMatchObject({ type: "review.revert", projectId: project.id, path: "src/App.tsx" });
  });

  it("accepts opaque project-scoped artifact commands", () => {
    expect(parseHostCommand({ id: "cmd-8", contractVersion: HOST_CONTRACT_VERSION, type: "artifact.refresh", projectId: project.id }))
      .toMatchObject({ type: "artifact.refresh", projectId: project.id });
    for (const type of ["artifact.load", "artifact.reveal", "artifact.open"] as const) {
      expect(parseHostCommand({ id: `cmd-${type}`, contractVersion: HOST_CONTRACT_VERSION, type, projectId: project.id, artifactId: "artifact-fingerprint" }))
        .toMatchObject({ type, projectId: project.id, artifactId: "artifact-fingerprint" });
    }
  });

  it("rejects obsolete versions and missing scope", () => {
    expect(parseHostCommand({ id: "cmd-1", contractVersion: 3, type: "runtime.stop" })).toBeNull();
    expect(parseHostCommand({ id: "cmd-1", contractVersion: HOST_CONTRACT_VERSION, type: "runtime.start", projectPath: project.path })).toBeNull();
    expect(parseHostCommand({ id: "cmd-1", contractVersion: HOST_CONTRACT_VERSION, type: "project.select" })).toBeNull();
    expect(parseHostCommand({ id: "cmd-1", contractVersion: HOST_CONTRACT_VERSION, type: "review.refresh" })).toBeNull();
    expect(parseHostCommand({ id: "cmd-1", contractVersion: HOST_CONTRACT_VERSION, type: "review.revert", projectId: project.id, path: "" })).toBeNull();
    expect(parseHostCommand({ id: "cmd-1", contractVersion: HOST_CONTRACT_VERSION, type: "artifact.load", projectId: project.id, artifactId: "" })).toBeNull();
    expect(parseHostCommand({ id: "cmd-1", contractVersion: HOST_CONTRACT_VERSION, type: "artifact.open", artifactId: "artifact-1" })).toBeNull();
  });

  it("accepts a durable workspace snapshot", () => {
    const event = {
      type: "workspace.snapshot",
      projects: [project],
      threads: [{ ...thread, recovery: { state: "interrupted", detail: "Saved session was interrupted." } }],
      selectedProjectId: project.id,
      selectedThreadId: thread.id,
    };
    expect(parseHostEvent(event)).toEqual(event);
    expect(parseHostEvent({ ...event, threads: [{ ...event.threads[0], recovery: { state: "paused" } }] })).toBeNull();
  });

  it("accepts a structured native review snapshot", () => {
    const event = {
      type: "review.snapshot",
      projectId: project.id,
      generatedAt: 1_720_000_000_200,
      files: [{
        id: "file-fingerprint",
        path: "src/App.tsx",
        status: "modified",
        additions: 1,
        deletions: 1,
        binary: false,
        truncated: false,
        hunks: [{
          header: "@@ -1,2 +1,2 @@",
          oldStart: 1,
          oldLines: 2,
          newStart: 1,
          newLines: 2,
          lines: [
            { kind: "deletion", oldLine: 1, newLine: null, content: "old" },
            { kind: "addition", oldLine: null, newLine: 1, content: "new" },
          ],
        }],
      }],
    };
    expect(parseHostEvent(event)).toEqual(event);
    expect(parseHostEvent({ ...event, files: [{ ...event.files[0], path: "" }] })).toBeNull();
    expect(parseHostEvent({ ...event, files: [{ ...event.files[0], hunks: [{ ...event.files[0].hunks[0], lines: [{ kind: "addition" }] }] }] })).toBeNull();
  });

  it("accepts bounded scoped artifact provenance and rejects unsafe metadata", () => {
    const provenance = {
      type: "artifact.provenance",
      projectId: project.id,
      threadId: thread.id,
      runtimeId: "runtime-1",
      artifactId: "artifact-fingerprint",
      source: "tool-result",
      label: "Generated report",
      eventType: "tool-result",
      createdAt: 1_720_000_000_400,
      revision: "rev-1",
    };
    expect(parseHostEvent(provenance)).toEqual(provenance);
    expect(parseHostEvent({ ...provenance, artifactId: "/tmp/report.md" })).toBeNull();
    expect(parseHostEvent({ ...provenance, label: "x".repeat(161) })).toBeNull();
    expect(parseHostEvent({ ...provenance, threadId: "" })).toBeNull();
  });

  it("accepts metadata-only artifact snapshots and one bounded preview payload", () => {
    const artifact = {
      id: "artifact-fingerprint",
      path: "reports/summary.md",
      kind: "text",
      mimeType: "text/markdown",
      byteSize: 128,
    };
    const snapshot = {
      type: "artifact.snapshot",
      projectId: project.id,
      generatedAt: 1_720_000_000_300,
      artifacts: [artifact],
    };
    const preview = {
      type: "artifact.preview",
      projectId: project.id,
      artifactId: artifact.id,
      kind: "text",
      mimeType: artifact.mimeType,
      byteSize: artifact.byteSize,
      truncated: false,
      text: "# Summary",
    };

    expect(parseHostEvent(snapshot)).toEqual(snapshot);
    expect(parseHostEvent(preview)).toEqual(preview);
    expect(parseHostEvent({ ...snapshot, artifacts: [{ ...artifact, path: "" }] })).toBeNull();
    expect(parseHostEvent({ ...preview, kind: "image", text: undefined, dataUrl: "javascript:alert(1)" })).toBeNull();
    expect(parseHostEvent({ ...preview, kind: "image", text: undefined, dataUrl: undefined, truncated: true })).toEqual({
      ...preview,
      kind: "image",
      text: undefined,
      dataUrl: undefined,
      truncated: true,
    });
    expect(parseHostEvent({ ...preview, kind: "image", text: undefined, dataUrl: undefined, truncated: false })).toBeNull();
    expect(parseHostEvent({ ...preview, kind: "text", text: undefined })).toBeNull();
  });

  it("requires project and thread attribution on runtime events", () => {
    const raw = { type: "future_runtime_event", nested: { value: 1 } };
    expect(parseHostEvent({
      type: "runtime.event",
      projectPath: project.path,
      threadId: thread.id,
      event: raw,
    })).toEqual({ type: "runtime.event", projectPath: project.path, threadId: thread.id, event: raw });
    expect(parseHostEvent({ type: "runtime.event", projectPath: project.path, event: raw })).toBeNull();
  });

  it("rejects malformed workspace records and unknown bridge messages", () => {
    expect(parseHostEvent({
      type: "workspace.snapshot",
      projects: [project],
      threads: [{ ...thread, approvalPolicy: undefined }],
      selectedProjectId: project.id,
      selectedThreadId: thread.id,
    })).toBeNull();
    expect(parseHostEvent({
      type: "workspace.snapshot",
      projects: [project],
      threads: [{ ...thread, approvalPolicy: "always" }],
      selectedProjectId: project.id,
      selectedThreadId: thread.id,
    })).toBeNull();
    expect(parseHostEvent({
      type: "workspace.snapshot",
      projects: [{ ...project, available: "yes" }],
      threads: [thread],
      selectedProjectId: project.id,
      selectedThreadId: thread.id,
    })).toBeNull();
    expect(parseHostEvent({ type: "host.telemetry", payload: {} })).toBeNull();
  });
});
