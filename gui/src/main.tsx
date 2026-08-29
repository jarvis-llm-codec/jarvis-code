import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./design-system/astryx.css";
import { App } from "./app/App";
import { JarvisTheme } from "./design-system";
import { createAppBridge } from "./platform/app-bridge";
import { createWebKitBridge } from "./platform/native-bridge";
import { createPreviewBridge } from "./platform/preview-bridge";

const nativeBridge = createWebKitBridge();
const previewBridge = !nativeBridge && import.meta.env.DEV ? createPreviewBridge() : undefined;
const bridge = createAppBridge(undefined, nativeBridge, previewBridge);
window.addEventListener("beforeunload", () => bridge.dispose(), { once: true });

const root = document.getElementById("root");
if (!root) throw new Error("Jarvis renderer root was not found");

createRoot(root).render(
  <StrictMode>
    <JarvisTheme mode="product">
      <App bridge={bridge} />
    </JarvisTheme>
  </StrictMode>,
);
