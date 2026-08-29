import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { HOST_CONTRACT_VERSION } from "./host-contract";
import { parseHostCommand, parseHostEvent } from "./validators";

interface FixtureSet {
  contractVersion: number;
  windowsHost: {
    shell: "WinUI 3";
    webView: "WebView2";
    bridge: "CoreWebView2.WebMessageReceived";
    runtimeTransport: "jarvis --mode rpc over stdio JSONL";
  };
  hostReady: {
    type: "host.ready";
    contractVersion: number;
    platform: "windows";
  };
  authority: {
    ids: "native-owned";
    paths: "native-canonicalized";
    bridge: "WebView2 postMessage bridge";
  };
  pathRisks: string[];
  nativeConformanceRequired: string[];
  commands: unknown[];
  events: unknown[];
  windowsOnlyVerification: string[];
}

function loadFixtureSet(): FixtureSet {
  const fixturePath = resolve(__dirname, "../../docs/windows/host-contract-v14-fixtures.json");
  return JSON.parse(readFileSync(fixturePath, "utf8")) as FixtureSet;
}

describe("Windows WinUI host contract fixtures", () => {
  it("pins the Windows host to WinUI 3 + WebView2 on Host Contract v14", () => {
    const fixtures = loadFixtureSet();

    expect(fixtures.contractVersion).toBe(HOST_CONTRACT_VERSION);
    expect(fixtures.windowsHost).toEqual({
      shell: "WinUI 3",
      webView: "WebView2",
      bridge: "CoreWebView2.WebMessageReceived",
      runtimeTransport: "jarvis --mode rpc over stdio JSONL",
    });
    expect(fixtures.hostReady).toEqual({
      type: "host.ready",
      contractVersion: HOST_CONTRACT_VERSION,
      platform: "windows",
    });
    expect(fixtures.authority).toEqual({
      ids: "native-owned",
      paths: "native-canonicalized",
      bridge: "WebView2 postMessage bridge",
    });
  });

  it("records Windows path and junction risks that macOS cannot verify", () => {
    const fixtures = loadFixtureSet();

    expect(fixtures.pathRisks).toEqual([
      "drive-letter canonicalization and case-insensitive matching",
      "UNC path normalization and share availability",
      "junction and symlink containment inside the selected project boundary",
      "long-path handling and MAX_PATH fallback behavior",
    ]);
    expect(fixtures.nativeConformanceRequired).toEqual([
      "reject paths outside the native-selected project",
      "normalize drive-letter case before containment checks",
      "reject or explicitly allowlist UNC roots",
      "reject traversal and junction or symlink escapes",
      "support long paths without weakening containment",
      "terminate the Jarvis process tree with a Windows Job Object",
    ]);
  });

  it("contains renderer commands that the shared validator accepts unchanged", () => {
    const fixtures = loadFixtureSet();

    expect(fixtures.commands.map(parseHostCommand)).toEqual(fixtures.commands);
  });

  it("pins both busy prompt delivery shapes for the future Windows host", () => {
    const fixtures = loadFixtureSet();
    const runtimePrompts = fixtures.commands.filter((command) =>
      typeof command === "object" && command !== null && (command as { type?: unknown }).type === "runtime.prompt"
    ) as Array<{ delivery?: unknown }>;

    expect(runtimePrompts.map((command) => command.delivery)).toEqual(["followUp", "steer"]);
  });

  it("contains native events that the shared renderer validator accepts unchanged", () => {
    const fixtures = loadFixtureSet();

    expect(fixtures.events.map(parseHostEvent)).toEqual(fixtures.events);
  });

  it("records Windows-only checks that cannot be truthfully run on macOS", () => {
    const fixtures = loadFixtureSet();

    expect(fixtures.windowsOnlyVerification).toEqual([
      "dotnet build windows/JarvisCode.WindowsHost.sln -c Release",
      "windows/scripts/Verify-WebView2Runtime.ps1",
      "windows/scripts/Verify-JarvisRuntime.ps1",
      "windows/scripts/Package-MSIX.ps1 -Configuration Release",
      "windows/scripts/Verify-MSIXSignature.ps1",
    ]);
  });
});
