import type { Attachment, AttachmentsSnapshot, HostEvent } from "../../contracts/host-contract";

export interface AttachmentsState {
  /** Native file dialog is open / resolving. */
  picking: boolean;
  attachments: Attachment[];
}

export function createInitialAttachmentsState(): AttachmentsState {
  return { picking: false, attachments: [] };
}

export type AttachmentsAction =
  | { type: "pick-requested" }
  | { type: "remove-requested"; attachmentId: string }
  | { type: "clear-requested" }
  | { type: "host-event"; event: HostEvent };

export function attachmentsReducer(state: AttachmentsState, action: AttachmentsAction): AttachmentsState {
  switch (action.type) {
    case "pick-requested":
      return { ...state, picking: true };
    case "remove-requested":
      // Optimistic removal; the host snapshot is authoritative.
      return { ...state, attachments: state.attachments.filter((a) => a.id !== action.attachmentId) };
    case "clear-requested":
      return { ...state, attachments: [] };
    case "host-event": {
      if (action.event.type !== "attachments.snapshot") return state;
      const snap = action.event as AttachmentsSnapshot & { type: "attachments.snapshot" };
      return { picking: snap.picking, attachments: snap.attachments };
    }
    default:
      return state;
  }
}
