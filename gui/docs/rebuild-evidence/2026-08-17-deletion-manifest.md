# Bounded Deletion Manifest — 2026-08-17

This manifest records the exact paths changed under the approved renderer
rebuild boundary. It does not authorize deletion outside this list.

## Generated artifacts removed before rebuild

- `artifacts/Jarvis Code.app`
- `artifacts/release/`
- `dist/`
- `macos/.build/`
- `macos/Sources/JarvisCodeApp/Resources/renderer/index.html`

The resource directory and `.gitkeep` were preserved. These paths are
regenerable by the package/build scripts.

## Legacy renderer surface removed

- `src/app/App.test.tsx` — replaced by `src/app/App.vertical-slice.test.tsx`
- `src/app/ArtifactPanel.test.tsx`
- `src/app/ArtifactPanel.tsx`
- `src/app/Inspector.tsx`
- `src/app/ProjectSidebar.tsx`
- `src/app/RetryStatus.test.tsx`
- `src/app/RetryStatus.tsx`
- `src/app/ReviewPanel.test.tsx`
- `src/app/ReviewPanel.tsx`
- `src/app/RuntimeQueue.test.tsx`
- `src/app/RuntimeQueue.tsx`
- `src/app/SettingsSurface.tsx`
- `src/app/Timeline.tsx`
- `src/app/WorktreePanel.test.tsx`
- `src/app/WorktreePanel.tsx`
- `src/app/WorkspaceTabs.tsx`

The new renderer surface is:

- `src/app/App.tsx`
- `src/app/AppShell.tsx`
- `src/app/TimelineView.tsx`
- `src/app/Composer.tsx`
- `src/app/App.vertical-slice.test.tsx`
- `src/styles.css`

## Explicitly preserved

- `src/contracts/`
- `src/platform/`
- `src/features/`
- `src/design-system/`
- `macos/Sources/JarvisCodeApp/`
- packaging and verification scripts
- `.idea/`, `.jarvis-map/`, `.superpowers/`, `.omx/`, `.impeccable/`
- historical and current documentation
- user project data and runtime session data

## Recovery pointer

The pre-rebuild renderer and related dirty files are copied at
`/private/tmp/jarvis-rebuild-backup-20260817/`.
