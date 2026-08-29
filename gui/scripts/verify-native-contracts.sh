#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUTPUT="$ROOT/macos/.build/native-contract-probe"
mkdir -p "$(dirname "$OUTPUT")"

swiftc \
  "$ROOT/macos/Sources/JarvisCodeApp/PackagedRendererLocator.swift" \
  "$ROOT/macos/Sources/JarvisCodeApp/HostContracts.swift" \
  "$ROOT/macos/Sources/JarvisCodeApp/ApprovalPolicyScope.swift" \
  "$ROOT/macos/Sources/JarvisCodeApp/RuntimeSettings.swift" \
  "$ROOT/macos/Sources/JarvisCodeApp/RuntimeStats.swift" \
  "$ROOT/macos/Sources/JarvisCodeApp/RuntimeLastAssistantText.swift" \
  "$ROOT/macos/Sources/JarvisCodeApp/GitReviewService.swift" \
  "$ROOT/macos/Sources/JarvisCodeApp/GitWorktreeService.swift" \
  "$ROOT/macos/Sources/JarvisCodeApp/ArtifactPreviewService.swift" \
  "$ROOT/macos/Sources/JarvisCodeApp/ProjectAccessStore.swift" \
  "$ROOT/macos/Sources/JarvisCodeApp/RuntimeLineDecoder.swift" \
  "$ROOT/macos/Sources/JarvisCodeApp/RuntimeLogArchive.swift" \
  "$ROOT/macos/Sources/JarvisCodeApp/RuntimeSupervisor.swift" \
  "$ROOT/macos/Verification/main.swift" \
  -o "$OUTPUT"

"$OUTPUT"
