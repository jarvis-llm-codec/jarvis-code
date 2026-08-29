import { describe, expect, it } from "vitest";

import { attachmentsReducer, createInitialAttachmentsState } from "./attachments-state";
import type { Attachment } from "../../contracts/host-contract";

const att = (id: string): Attachment => ({ id, name: `${id}.pdf`, kind: "pdf", mimeType: "application/pdf", byteSize: 1000 });

describe("attachmentsReducer", () => {
  it("flags picking, then a snapshot replaces the list + clears picking", () => {
    let state = createInitialAttachmentsState();
    state = attachmentsReducer(state, { type: "pick-requested" });
    expect(state.picking).toBe(true);

    state = attachmentsReducer(state, {
      type: "host-event",
      event: { type: "attachments.snapshot", picking: false, attachments: [att("a1"), att("a2")] },
    });
    expect(state.picking).toBe(false);
    expect(state.attachments.map((a) => a.id)).toEqual(["a1", "a2"]);
  });

  it("optimistically removes an attachment", () => {
    let state = { picking: false, attachments: [att("a1"), att("a2")] };
    state = attachmentsReducer(state, { type: "remove-requested", attachmentId: "a1" });
    expect(state.attachments.map((a) => a.id)).toEqual(["a2"]);
  });

  it("clears all attachments", () => {
    let state = { picking: false, attachments: [att("a1")] };
    state = attachmentsReducer(state, { type: "clear-requested" });
    expect(state.attachments).toEqual([]);
  });

  it("ignores unrelated events", () => {
    const state = createInitialAttachmentsState();
    const next = attachmentsReducer(state, {
      type: "host-event",
      event: { type: "accounts.snapshot", scanning: false, accounts: [] },
    });
    expect(next).toBe(state);
  });
});
