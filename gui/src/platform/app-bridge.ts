import { NativeBridge } from "./native-bridge";

function createUnavailableBridge(): NativeBridge {
  const bridge = new NativeBridge({
    postMessage(command) {
      queueMicrotask(() => bridge.receive({
        type: "host.error",
        commandId: command.id,
        code: "native-host-unavailable",
        message: "Jarvis native host is unavailable. Launch the packaged macOS app.",
        recoverable: true,
      }));
    },
  });
  return bridge;
}

export function createAppBridge(
  providedBridge: NativeBridge | undefined,
  nativeBridge: NativeBridge | null,
  previewBridge: NativeBridge | undefined,
): NativeBridge {
  return providedBridge ?? nativeBridge ?? previewBridge ?? createUnavailableBridge();
}
