import type { AccountsSnapshot, DetectedAccount, HostEvent } from "../../contracts/host-contract";

export interface AccountsState {
  scanning: boolean;
  accounts: DetectedAccount[];
  scannedAt: number | null;
  /** provider+source keys with a register command in flight. */
  registering: string[];
}

export function createInitialAccountsState(): AccountsState {
  return { scanning: false, accounts: [], scannedAt: null, registering: [] };
}

export function accountKey(a: Pick<DetectedAccount, "provider" | "source">): string {
  return `${a.provider}::${a.source}`;
}

export type AccountsAction =
  | { type: "scan-requested" }
  | { type: "register-requested"; provider: string; source: string }
  | { type: "host-event"; event: HostEvent };

export function accountsReducer(state: AccountsState, action: AccountsAction): AccountsState {
  switch (action.type) {
    case "scan-requested":
      return { ...state, scanning: true };
    case "register-requested": {
      const key = accountKey({ provider: action.provider, source: action.source });
      if (state.registering.includes(key)) return state;
      return { ...state, registering: [...state.registering, key] };
    }
    case "host-event": {
      if (action.event.type !== "accounts.snapshot") return state;
      const snap = action.event as AccountsSnapshot & { type: "accounts.snapshot" };
      return {
        scanning: snap.scanning,
        accounts: snap.accounts,
        scannedAt: snap.scannedAt ?? state.scannedAt,
        // Clear registering flags for accounts now reported as registered.
        registering: state.registering.filter(
          (key) => !snap.accounts.some((a) => accountKey(a) === key && a.registered),
        ),
      };
    }
    default:
      return state;
  }
}
