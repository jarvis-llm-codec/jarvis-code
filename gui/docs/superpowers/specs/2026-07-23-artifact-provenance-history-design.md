# Artifact provenance and bounded history

## Goal

Extend the existing Git-derived artifact preview with runtime-derived provenance without giving the renderer filesystem or provenance authority.

## First slice

- Add a versioned `artifact.provenance` host event scoped to the selected project/thread.
- Native derives provenance only from runtime events received for that selected scope.
- Runtime payloads contain bounded, opaque artifact IDs and display metadata; they never contain renderer-supplied paths.
- The renderer stores a bounded history of native artifact references and ignores stale project/thread events.
- Existing `artifact.snapshot`, `artifact.preview`, Open, Reveal, freshness, symlink, and traversal rules remain unchanged.

## Contract shape

`artifact.provenance` carries:

- `projectId`, `threadId`, and `runtimeId` scope
- `artifactId` (opaque and already present in the native artifact catalog)
- `source`: `runtime-event` or `tool-result`
- bounded `label`, `eventType`, and `createdAt`
- optional bounded `revision` identifier

History is capped by count and metadata size. Missing, deleted, stale, or unresolved artifact IDs are represented as explicit unavailable entries; they are not silently converted into paths or successful previews.

## Non-goals

- No active HTML/SVG execution; that is f4 and requires a separate sandboxed WebView.
- No general file browser, artifact deletion, or renderer-owned provenance links.
- No persistence across launches until the native history storage boundary is specified.

## Verification

- TypeScript contract and validator tests reject missing scope, non-opaque/oversized IDs, unbounded labels, and stale events.
- Reducer tests cover bounded history, current-vs-history distinction, empty/unavailable states, and stale scope rejection.
- Run the targeted Vitest suite, then `npm run check`, `npm run macos:package`, `npm run macos:verify-bundle`, and `git diff --check`.
