# Artifact Preview Inspector Design

**Date:** 2026-07-13
**Status:** Historical capability design; scope and execution are governed by [`docs/PRODUCT_MASTER_PLAN.md`](../../PRODUCT_MASTER_PLAN.md)

> This document preserves the bounded artifact-preview safety rationale. It is not an independent product roadmap or permission to create a permanent Artifact tab.

## Goal

Add a real artifact/preview mode to the contextual inspector without turning Jarvis Code into a file browser or granting the renderer filesystem authority.

## Product boundary

Artifacts are the current selected repository's changed, non-deleted working-tree files. The native host derives them from the same bounded Git snapshot used by Review. The first slice does not infer paths from assistant prose or tool output, browse unchanged project files, edit artifacts, execute HTML/SVG, or persist artifact history.

## Native authority

Host Contract v4 adds four commands:

- `artifact.refresh { projectId }`
- `artifact.load { projectId, artifactId }`
- `artifact.reveal { projectId, artifactId }`
- `artifact.open { projectId, artifactId }`

The renderer never supplies a filesystem path. `ArtifactPreviewService` refreshes the current Git snapshot, resolves an opaque artifact ID to one current changed file, rejects deleted files, directories, symlinks, stale IDs, traversal, and any resolved URL outside the selected bookmarked root, and bounds every read.

Two events keep list and payload lifecycles separate:

- `artifact.snapshot` contains project-scoped metadata only.
- `artifact.preview` contains one selected artifact's bounded preview payload.

Text is decoded as UTF-8 and capped at 256 KiB. PNG, JPEG, GIF, and WebP are emitted as bounded data URLs capped at 8 MiB. PDF and unsupported formats expose metadata plus native Open/Reveal actions but are not embedded. HTML and SVG are treated as text, never active content.

## Renderer model

A pure artifact reducer owns loading/error state, selected ID, metadata, and the currently loaded preview. It resets on project changes and ignores stale project/artifact events. Selecting an artifact issues `artifact.load`; a changed fingerprint becomes a new ID, so stale content cannot be retained.

The inspector gains three familiar tabs: Review, Preview, and Session. Preview uses a compact artifact queue followed by one content surface:

- text: escaped `<pre>` content with truncation notice;
- image: bounded data URL in an `<img>` with filename alt text;
- PDF/unsupported: honest metadata state with Open and Reveal actions;
- no artifacts: explanatory empty state;
- loading/error: persistent accessible status copy.

No nested cards, decorative motion, or permanent fourth column are added. Existing graphite surfaces, Jarvis orange selection, visible focus, and reduced-motion behavior remain unchanged.

## Failure behavior

A stale artifact ID, changed repository, invalid UTF-8 text, symlink action, or unavailable file produces a recoverable host error. Unsupported files, PDFs, and oversized images remain metadata-only with no renderer payload. The previous list remains visible, stale preview content is cleared on load errors, and Refresh is always available.

## Verification

- Validator tests prove malformed v4 commands/events are rejected.
- Native fixture probes prove only current changed files appear; stale IDs, traversal-equivalent symlinks, deleted files, and oversized payloads cannot be read; text/image classification and bounded loading work.
- Reducer tests prove project and artifact scoping.
- Component/App tests prove refresh, selection/load, safe text/image rendering, Open/Reveal commands, errors, and empty states.
- Full renderer, Swift, packaging, bundle, and diff checks must pass.
