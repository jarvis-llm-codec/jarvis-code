import { describe, expect, it } from "vitest";
import { accountsReducer, createInitialAccountsState } from "./accounts-state";
import type { HostEvent } from "../../contracts/host-contract";

describe("accountsReducer", () => {
  it("scan-requested sets scanning true", () => {
    const s = accountsReducer(createInitialAccountsState(), { type: "scan-requested" });
    expect(s.scanning).toBe(true);
  });

  it("host accounts.snapshot replaces accounts and clears scanning", () => {
    let s = accountsReducer(createInitialAccountsState(), { type: "scan-requested" });
    s = accountsReducer(s, {
      type: "host-event",
      event: {
        type: "accounts.snapshot",
        scanning: false,
        scannedAt: 123,
        accounts: [{ provider: "anthropic", label: "Claude", source: "claude-cli", registered: false, authKind: "oauth" }],
      } as HostEvent,
    });
    expect(s.scanning).toBe(false);
    expect(s.accounts).toHaveLength(1);
    expect(s.accounts[0].provider).toBe("anthropic");
    expect(s.scannedAt).toBe(123);
  });

  it("register-requested marks a key registering; snapshot clears it once registered", () => {
    let s = accountsReducer(createInitialAccountsState(), { type: "register-requested", provider: "anthropic", source: "claude-cli" });
    expect(s.registering).toContain("anthropic::claude-cli");
    s = accountsReducer(s, {
      type: "host-event",
      event: {
        type: "accounts.snapshot",
        scanning: false,
        accounts: [{ provider: "anthropic", label: "Claude", source: "claude-cli", registered: true }],
      } as HostEvent,
    });
    expect(s.registering).not.toContain("anthropic::claude-cli");
    expect(s.accounts[0].registered).toBe(true);
  });

  it("ignores unrelated host events", () => {
    const before = createInitialAccountsState();
    const s = accountsReducer(before, { type: "host-event", event: { type: "host.ack", commandId: "x" } as HostEvent });
    expect(s).toBe(before);
  });
});
