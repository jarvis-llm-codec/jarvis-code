import { describe, expect, it, vi } from "vitest";
import { HOST_CONTRACT_VERSION } from "../contracts/host-contract";
import { NativeBridge } from "./native-bridge";

function createBridge(timeoutMs = 50) {
  const postMessage = vi.fn();
  return { bridge: new NativeBridge({ postMessage }, { timeoutMs }), postMessage };
}

describe("NativeBridge", () => {
  it("adds a command id and resolves on host acknowledgement", async () => {
    const { bridge, postMessage } = createBridge();
    const onCommandId = vi.fn();
    const promise = bridge.send(
      { contractVersion: HOST_CONTRACT_VERSION, type: "runtime.stop" },
      onCommandId,
    );
    const sent = postMessage.mock.calls[0]?.[0];

    expect(onCommandId).toHaveBeenCalledWith(sent.id);

    expect(sent).toMatchObject({ contractVersion: HOST_CONTRACT_VERSION, type: "runtime.stop" });
    expect(sent.id).toMatch(/^cmd-/);

    bridge.receive({ type: "host.ack", commandId: sent.id });
    await expect(promise).resolves.toEqual({ type: "host.ack", commandId: sent.id });
  });

  it("publishes valid events and ignores malformed bridge input", () => {
    const { bridge } = createBridge();
    const listener = vi.fn();
    bridge.subscribe(listener);

    bridge.receive({ type: "runtime.status", projectPath: "/tmp/project", threadId: "thread-1", status: "ready" });
    bridge.receive({ type: "unknown.native.message" });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith({
      type: "runtime.status",
      projectPath: "/tmp/project",
      threadId: "thread-1",
      status: "ready",
    });
  });

  it("replays initial host state to a subscriber that attaches after navigation", () => {
    const { bridge } = createBridge();
    bridge.receive({ type: "host.ready", contractVersion: HOST_CONTRACT_VERSION, platform: "macos" });
    bridge.receive({
      type: "workspace.snapshot",
      projects: [],
      threads: [],
      selectedProjectId: null,
      selectedThreadId: null,
    });

    const listener = vi.fn();
    bridge.subscribe(listener);

    expect(listener).toHaveBeenNthCalledWith(1, {
      type: "host.ready",
      contractVersion: HOST_CONTRACT_VERSION,
      platform: "macos",
    });
    expect(listener).toHaveBeenNthCalledWith(2, {
      type: "workspace.snapshot",
      projects: [],
      threads: [],
      selectedProjectId: null,
      selectedThreadId: null,
    });
  });

  it("rejects host errors by command id", async () => {
    const { bridge, postMessage } = createBridge();
    const promise = bridge.send({ contractVersion: HOST_CONTRACT_VERSION, type: "runtime.abort" });
    const sent = postMessage.mock.calls[0]?.[0];
    bridge.receive({
      type: "host.error",
      commandId: sent.id,
      code: "not-running",
      message: "Runtime is not running",
      recoverable: true,
    });

    await expect(promise).rejects.toThrow("Runtime is not running");
  });

  it("times out unanswered commands and rejects pending work on dispose", async () => {
    vi.useFakeTimers();
    const { bridge } = createBridge(25);
    const timedOut = bridge.send({ contractVersion: HOST_CONTRACT_VERSION, type: "runtime.abort" });
    vi.advanceTimersByTime(26);
    await expect(timedOut).rejects.toThrow("timed out");

    const disposed = bridge.send({ contractVersion: HOST_CONTRACT_VERSION, type: "runtime.stop" });
    bridge.dispose();
    await expect(disposed).rejects.toThrow("disposed");
    vi.useRealTimers();
  });
});
