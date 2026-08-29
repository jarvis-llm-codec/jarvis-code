import { useEffect, useState } from "react";
import type { ReactElement } from "react";

import type { BrowserState } from "../../features/browser/browser-state";

export interface BrowserViewProps {
  /** Opaque native tab id for this browser tab, or null before the first open. */
  tabId: string | null;
  /** The URL this tab was created for (used before the first page event). */
  initialUrl: string;
  browser: BrowserState;
  onOpen: (url: string) => void;
  onNavigate: (tabId: string, url: string) => void;
  onBack: (tabId: string) => void;
  onForward: (tabId: string) => void;
  onReload: (tabId: string) => void;
  onOpenExternal: (url: string) => void;
}

/**
 * Chrome for one sandboxed browser tab. The renderer draws ONLY the chrome
 * (address bar + nav); the actual page is rendered by the native host's
 * sandboxed WKWebView positioned under this surface — never an iframe or any
 * renderer-controlled active content (BAN-002). Until a native page reports in,
 * this shows an honest beta state with the target URL + "Open externally",
 * never a fake rendered page.
 */
export function BrowserView({
  tabId,
  initialUrl,
  browser,
  onOpen,
  onNavigate,
  onBack,
  onForward,
  onReload,
  onOpenExternal,
}: BrowserViewProps): ReactElement {
  const page = tabId ? browser.pages[tabId] : undefined;
  const [address, setAddress] = useState(page?.url ?? initialUrl);

  // Open the native tab the first time this view mounts without one.
  useEffect(() => {
    if (!tabId && initialUrl) onOpen(initialUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the address bar in sync with the reported page url (unless being edited).
  useEffect(() => {
    if (page?.url) setAddress(page.url);
  }, [page?.url]);

  const submit = () => {
    const url = normalizeUrl(address);
    if (tabId) onNavigate(tabId, url);
    else onOpen(url);
  };

  const url = page?.url ?? initialUrl;
  const nativeRendered = Boolean(page && !page.error);

  return (
    <div className="jc-browser">
      <div className="jc-browser-chrome">
        <button type="button" className="jc-browser-nav" aria-label="Back" disabled={!tabId || !page?.canGoBack} onClick={() => tabId && onBack(tabId)}>←</button>
        <button type="button" className="jc-browser-nav" aria-label="Forward" disabled={!tabId || !page?.canGoForward} onClick={() => tabId && onForward(tabId)}>→</button>
        <button type="button" className="jc-browser-nav" aria-label="Reload" disabled={!tabId} onClick={() => tabId && onReload(tabId)}>↻</button>
        <input
          className="jc-browser-address"
          value={address}
          spellCheck={false}
          aria-label="Address"
          onChange={(e) => setAddress(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
        />
        {page?.loading ? <span className="jc-browser-loading" aria-label="Loading">…</span> : null}
      </div>

      {/* Native sandboxed WKWebView draws here (positioned by the host under this
          slot). The renderer paints no page content itself. */}
      <div className="jc-browser-surface" data-native-webview={tabId ?? ""} aria-label="Page">
        {!nativeRendered ? (
          <div className="jc-browser-fallback">
            <div className="jc-browser-badge"><span className="jc-menu-badge" data-kind="beta">beta</span></div>
            <p className="jc-browser-fallback-title">Sandboxed browser</p>
            <p className="jc-browser-fallback-url">{url}</p>
            {page?.error ? <p className="jc-browser-fallback-err">{page.error}</p> : (
              <p className="jc-empty-note">
                The page renders in the native host&apos;s sandboxed web view. Until the native
                BrowserService is running, open the target in your system browser.
              </p>
            )}
            <button type="button" className="jc-ide-action" onClick={() => onOpenExternal(url)}>Open externally</button>
          </div>
        ) : (
          <div className="jc-browser-native-note" aria-hidden="true">{page?.title ?? url}</div>
        )}
      </div>
    </div>
  );
}

function normalizeUrl(input: string): string {
  const s = input.trim();
  if (/^https?:\/\//i.test(s) || /^about:/i.test(s)) return s;
  if (/^localhost(:\d+)?/i.test(s) || /^127\.0\.0\.1(:\d+)?/i.test(s)) return `http://${s}`;
  return `https://${s}`;
}
