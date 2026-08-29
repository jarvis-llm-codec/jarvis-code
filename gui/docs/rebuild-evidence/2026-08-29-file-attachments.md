# 2026-08-29 — Live file attachments

## What
Turned the composer's "Files and folders" from an `unavailable` placeholder into
a live control, with a typed Host Contract behind it.

Design (capital rule): the renderer never touches the filesystem. The native
host owns the file dialog and the bytes; the renderer only ever holds an opaque
`id` + display metadata, mirroring `ArtifactSummary`'s opaque-id discipline.

## Contract (v12 -> v13)
- Types: `Attachment {id,name,kind,mimeType,byteSize,path?}`, `AttachmentsSnapshot {picking, attachments[]}`.
- Commands: `attachments.pick`, `attachments.remove {attachmentId}`, `attachments.clear`.
- Event: `attachments.snapshot`.
- `runtime.prompt` gains `attachmentIds?: string[]`; the prompt carries the ids, the runtime resolves them to bytes native-side.

## Renderer
- `features/attachments/attachments-state.ts` reducer (pick/remove/clear + snapshot) + tests.
- Controller wiring: pickAttachments / removeAttachment / clearAttachments; submitPrompt attaches `attachmentIds` and clears after send.
- Composer: "Files and folders" calls attachments.pick (live); attach cards render the real list with a corner remove; project pill above.

## Native (Swift)
- `AttachmentService.swift`: NSOpenPanel multi-select, mints opaque ids, keeps id->URL map native-side, exposes `urls(for:)` for the runtime to read bytes; kind/mimeType inference.
- HostContracts: hostContractVersion 12->13; attachments.pick/remove/clear + attachmentId decode.
- NativeHostController: inject AttachmentService; handle the 3 commands; emitAttachmentsSnapshot.

## Verification
- typecheck / lint / vitest (58, incl. attachments reducer 4) green.
- `swiftc -parse` clean on AttachmentService.swift, HostContracts.swift, NativeHostController.swift.
- Full `swift build` sandbox-blocked (same as prior native notes); NSOpenPanel round-trip + prompt byte-resolution need a build-capable env.
- Preview screenshot: two attach cards (PDF + text) round-trip via the harness mock.

## Open
- Runtime side: consume `attachmentIds` in the prompt path and read bytes via `AttachmentService.urls(for:)`.
- Image thumbnails (currently a generic glyph); provider multimodal wiring.
