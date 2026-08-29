# 2026-08-29 — Native BrowserService (agent browser, step 6)

## What
Native sandboxed browser for the agent-browser tab (plan step 6).
- `macos/Sources/JarvisCodeApp/BrowserService.swift` (new): one **sandboxed** WKWebView per opaque tabId. Non-persistent data store (no shared cookies/localStorage), JS enabled but isolated (no file:// to project, no host message-handler bridge). A WKNavigationDelegate enforces a scheme allowlist (https everywhere; http only for loopback/private-range dev servers, matching the web-preview workflow) and emits `browser.page` on start/finish/fail/title/nav changes.
- `HostContracts.swift`: browser.open/navigate/back/forward/reload/close command cases + `tabId` field/decoder; url reuses the existing inspector.openExternal validation.
- `NativeHostController.swift`: construct BrowserService; handle the 6 commands on the main thread (WKWebView is main-only); browserService.onPage → post a browser.page event.

## Trust boundary (BAN-002)
- The renderer holds only an opaque tabId and draws chrome (address/back/forward/reload). The page is rendered by the native sandboxed WKWebView; the renderer never renders active content from an artifact path or controls a web engine.
- Scheme allowlist blocks file:// and anything outside https / local-dev http, both at load time and in the navigation delegate (in-page navigations too).

## Verification
- `swiftc -parse` clean on BrowserService.swift, HostContracts.swift, NativeHostController.swift.
- Renderer gate green: typecheck / lint / vitest (browser reducer + contracts).
- Full `swift build` + positioning the WKWebView under the renderer's `.jc-browser-surface` (data-native-webview=tabId) is build-env gated — see docs/BUILD_VERIFICATION_CHECKLIST.md.

## Open (build-env / runtime)
- Position/size the per-tab WKWebView under the renderer surface as the tab activates/resizes (host window layer).
- Favicon capture (faviconDataUrl) is contract-ready but not emitted yet.
- Cookie/session sharing with the user's real browser stays out of scope (attach-mode territory), per plan.
