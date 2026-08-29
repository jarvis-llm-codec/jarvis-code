#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="${1:-$ROOT/artifacts/Jarvis Code.app}"
PLIST="$APP/Contents/Info.plist"
EXECUTABLE="$APP/Contents/MacOS/JarvisCodeDesktop"
RESOURCE_BUNDLE="$APP/Contents/Resources/JarvisCodeDesktop_JarvisCodeApp.bundle"

[[ -d "$APP" ]] || { printf 'Missing app bundle: %s\n' "$APP" >&2; exit 1; }
[[ -x "$EXECUTABLE" ]] || { printf 'Missing executable: %s\n' "$EXECUTABLE" >&2; exit 1; }
[[ -f "$PLIST" ]] || { printf 'Missing Info.plist: %s\n' "$PLIST" >&2; exit 1; }
[[ -d "$RESOURCE_BUNDLE" ]] || { printf 'Missing renderer resource bundle: %s\n' "$RESOURCE_BUNDLE" >&2; exit 1; }
RENDERER_INDEX="$RESOURCE_BUNDLE/renderer/index.html"
[[ -f "$RENDERER_INDEX" ]] || {
  printf 'Renderer entry point is missing at %s\n' "$RENDERER_INDEX" >&2
  exit 1
}
bash "$ROOT/scripts/verify-renderer-bundle.sh" "$RENDERER_INDEX"

plutil -lint "$PLIST" >/dev/null
codesign --verify --deep --strict "$APP"
file "$EXECUTABLE" | grep -q 'Mach-O'

printf 'Verified %s\n' "$APP"
