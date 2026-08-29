import type { HostCommand, HostCommandInput, HostEvent, HostTransport } from "../contracts/host-contract";
import { parseHostEvent } from "../contracts/validators";

export class HostCommandError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly recoverable: boolean,
  ) {
    super(message);
    this.name = "HostCommandError";
  }
}

interface BridgeOptions {
  timeoutMs?: number;
}

interface PendingCommand {
  resolve: (event: Extract<HostEvent, { type: "host.ack" }>) => void;
  reject: (error: Error) => void;
  timeout: ReturnType<typeof setTimeout>;
}

export class NativeBridge {
  private readonly listeners = new Set<(event: HostEvent) => void>();
  private readonly pending = new Map<string, PendingCommand>();
  private readonly retainedEvents = new Map<"host.ready" | "workspace.snapshot", HostEvent>();
  private readonly timeoutMs: number;
  private sequence = 0;
  private disposed = false;

  constructor(
    private readonly transport: HostTransport,
    options: BridgeOptions = {},
  ) {
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  subscribe(listener: (event: HostEvent) => void): () => void {
    if (this.disposed) throw new Error("Native bridge is disposed");
    this.listeners.add(listener);
    for (const event of this.retainedEvents.values()) listener(event);
    return () => this.listeners.delete(listener);
  }

  send(
    input: HostCommandInput,
    onCommandId?: (commandId: string) => void,
  ): Promise<Extract<HostEvent, { type: "host.ack" }>> {
    if (this.disposed) return Promise.reject(new Error("Native bridge is disposed"));
    const id = `cmd-${Date.now().toString(36)}-${++this.sequence}`;
    const command = { ...input, id } as HostCommand;
    onCommandId?.(id);

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Host command ${command.type} timed out`));
      }, this.timeoutMs);
      this.pending.set(id, { resolve, reject, timeout });
      try {
        this.transport.postMessage(command);
      } catch (error) {
        clearTimeout(timeout);
        this.pending.delete(id);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  receive(rawEvent: unknown): void {
    if (this.disposed) return;
    const event = parseHostEvent(rawEvent);
    if (!event) return;

    if (event.type === "host.ready" || event.type === "workspace.snapshot") {
      this.retainedEvents.set(event.type, event);
    }

    if (event.type === "host.ack") {
      const pending = this.pending.get(event.commandId);
      if (pending) {
        clearTimeout(pending.timeout);
        this.pending.delete(event.commandId);
        pending.resolve(event);
      }
    } else if (event.type === "host.error" && event.commandId) {
      const pending = this.pending.get(event.commandId);
      if (pending) {
        clearTimeout(pending.timeout);
        this.pending.delete(event.commandId);
        pending.reject(new HostCommandError(event.message, event.code, event.recoverable));
      }
    }

    for (const listener of this.listeners) listener(event);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timeout);
      pending.reject(new Error("Native bridge disposed before command completed"));
    }
    this.pending.clear();
    this.listeners.clear();
  }
}

interface JarvisWindow extends Window {
  webkit?: {
    messageHandlers?: {
      jarvisHost?: { postMessage(command: HostCommand): void };
    };
  };
  jarvisHostReceive?: (event: unknown) => void;
}

export function createWebKitBridge(target: JarvisWindow = window): NativeBridge | null {
  const handler = target.webkit?.messageHandlers?.jarvisHost;
  if (!handler) return null;
  const bridge = new NativeBridge({ postMessage: (command) => handler.postMessage(command) });
  target.jarvisHostReceive = (event) => bridge.receive(event);
  return bridge;
}
