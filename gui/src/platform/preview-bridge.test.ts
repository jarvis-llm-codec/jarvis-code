import { afterEach, describe, expect, it, vi } from "vitest";
import { HOST_CONTRACT_VERSION, type HostEvent } from "../contracts/host-contract";
import { createPreviewBridge } from "./preview-bridge";

describe("createPreviewBridge", () => {
  afterEach(() => vi.useRealTimers());

  it("mirrors busy steer and follow-up prompts into separate authoritative queues", async () => {
    vi.useFakeTimers();
    const bridge = createPreviewBridge();
    const events: HostEvent[] = [];
    bridge.subscribe((event) => events.push(event));

    const first = bridge.send({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.prompt",
      text: "Inspect the project",
    });
    const steer = bridge.send({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.prompt",
      text: "Prioritize the failing test",
      delivery: "steer",
    });
    const followUp = bridge.send({
      contractVersion: HOST_CONTRACT_VERSION,
      type: "runtime.prompt",
      text: "Summarize the result",
      delivery: "followUp",
    });

    await vi.advanceTimersByTimeAsync(21);
    await Promise.all([first, steer, followUp]);

    expect(events).toContainEqual({
      type: "runtime.event",
      projectPath: "/Users/demo/jarvis_workspace/sample-project",
      threadId: "preview-thread",
      event: {
        type: "queue_update",
        steering: ["Prioritize the failing test"],
        followUp: ["Summarize the result"],
      },
    });

    bridge.dispose();
  });

  it("auto-plays the approval scenario from ?scenario=approval into a confirm request", async () => {
    vi.useFakeTimers();
    const original = window.location.search;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, search: "?scenario=approval" },
    });

    const bridge = createPreviewBridge();
    const events: HostEvent[] = [];
    bridge.subscribe((event) => events.push(event));

    await vi.advanceTimersByTimeAsync(400);

    const approval = events.find(
      (event) =>
        event.type === "runtime.event" &&
        (event as { event?: { type?: string; method?: string } }).event?.type === "extension_ui_request" &&
        (event as { event?: { method?: string } }).event?.method === "confirm",
    );
    expect(approval).toBeDefined();

    bridge.dispose();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, search: original },
    });
  });
});
