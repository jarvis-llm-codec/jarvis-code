# Artifact Preview Inspector Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a native-authorized Preview inspector that safely lists and previews current changed-file artifacts.

**Architecture:** Host Contract v4 separates metadata refresh from one-item payload loading and uses opaque artifact IDs instead of renderer paths. A native `ArtifactPreviewService` derives candidates from `GitReviewService`, enforces the selected project root and bounded safe formats, while a pure React reducer and `ArtifactPanel` render project-scoped state.

**Tech Stack:** Swift 5.10, AppKit/WKWebView, React 19, TypeScript 5.8, Vitest, Testing Library.

---

## File structure

- Create `macos/Sources/JarvisCodeApp/ArtifactPreviewService.swift`: candidate derivation, opaque-ID lookup, path containment, classification, bounded text/image reads, and payload serialization.
- Create `src/features/artifact/artifact-state.ts`: project-scoped list/selection/preview reducer.
- Create `src/features/artifact/artifact-state.test.ts`: stale scope, selection, loading, and payload tests.
- Create `src/app/ArtifactPanel.tsx`: accessible queue and content preview.
- Create `src/app/ArtifactPanel.test.tsx`: safe rendering and action tests.
- Modify synchronized TypeScript/Swift host contracts and validators for v4.
- Modify `NativeHostController.swift` to execute artifact work against only the selected native project.
- Modify `App.tsx`, `Inspector.tsx`, preview bridge, styles, native probe, scripts, and docs to integrate the slice.

## Task 1: Host Contract v4

- [ ] Add validator tests for `artifact.refresh`, `artifact.load`, `artifact.reveal`, and `artifact.open`; require `projectId` and opaque `artifactId` where applicable.
- [ ] Add event tests for metadata-only `artifact.snapshot` and one-item `artifact.preview`, including rejection of malformed kind-specific payloads.
- [ ] Run `npm test -- src/contracts/validators.test.ts`; expect failures because contract v4 artifact types do not exist.
- [ ] Add `ArtifactKind`, `ArtifactSummary`, and `ArtifactPreview` types, commands, and events; bump synchronized TypeScript/Swift versions to 4.
- [ ] Run the focused validator test; expect PASS.

## Task 2: Native artifact authority

- [ ] Extend `macos/Verification/main.swift` with changed text, PNG-signature fixture, deleted file, oversized image, and escaping symlink cases.
- [ ] Assert metadata contains only current non-deleted changes and that text/image loads are classified and bounded.
- [ ] Assert stale IDs, deleted files, symlinks, invalid IDs, and oversized images fail without reading outside the root.
- [ ] Run `npm run macos:test`; expect compilation failure because `ArtifactPreviewService` is missing.
- [ ] Implement `ArtifactPreviewService.swift` using a fresh `GitReviewService.snapshot`, opaque current fingerprints, canonical containment checks, `FileHandle` bounded reads, active-content-as-text policy, and metadata/payload event serializers.
- [ ] Add the service to `scripts/verify-native-contracts.sh`; decode v4 commands and wire asynchronous refresh/load plus main-thread Open/Reveal actions in `NativeHostController`.
- [ ] Run `npm run macos:test`; expect PASS.

## Task 3: Renderer artifact model

- [ ] Create reducer tests for refresh, authoritative lists, project reset, selection, preview loading, stale preview rejection, command failure clearing stale content, and changed-ID invalidation.
- [ ] Run `npm test -- src/features/artifact/artifact-state.test.ts`; expect missing-module failure.
- [ ] Implement the smallest typed reducer satisfying those contracts.
- [ ] Run the focused reducer test; expect PASS.

## Task 4: Preview inspector UI

- [ ] Add `ArtifactPanel` tests for refresh, artifact selection, escaped text, bounded image data URL rendering, truncation messaging, metadata-only PDF/unsupported states, and Open/Reveal callbacks.
- [ ] Extend `App.test.tsx` to prove opening Preview refreshes the selected project, selection sends `artifact.load` with an opaque ID, and Open/Reveal never send a path.
- [ ] Run the focused component/App tests; expect failures because Preview UI is absent.
- [ ] Implement `ArtifactPanel`, add the Preview tab to `Inspector`, connect reducer/bridge commands in `App`, and add a development-only preview snapshot.
- [ ] Add compact queue/content styles with visible focus and existing reduced-motion behavior; never execute artifact HTML or SVG.
- [ ] Run focused component and App tests; expect PASS.

## Task 5: Documentation and verification

- [ ] Update `README.md`, `docs/architecture.md`, and `docs/implementation-status.md` with Host Contract v4, native artifact authority, supported formats, and remaining boundaries.
- [ ] Run `npm run check`; expect all Vitest, TypeScript, ESLint, Vite, native probes, and Swift build checks to pass.
- [ ] Run `npm run macos:package` and `npm run macos:verify-bundle`; expect a valid ad-hoc-signed app.
- [ ] Run `git diff --check`, inspect `git status --short`, and review the complete diff for path, payload, stale-state, accessibility, and active-content risks.
- [ ] Commit only the intended Milestone 4 files after all final checks pass.
