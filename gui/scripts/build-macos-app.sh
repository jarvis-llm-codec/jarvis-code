#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RENDERER_RESOURCE="$ROOT/macos/Sources/JarvisCodeApp/Resources/renderer"
APP="$ROOT/artifacts/Jarvis Code.app"

cd "$ROOT"
npm run build

mkdir -p "$RENDERER_RESOURCE"
find "$RENDERER_RESOURCE" -mindepth 1 ! -name '.gitkeep' -exec rm -rf {} +
cp -R "$ROOT/dist/renderer/." "$RENDERER_RESOURCE/"

swift build -c release --package-path "$ROOT/macos"
RELEASE_DIR="$(swift build -c release --package-path "$ROOT/macos" --show-bin-path)"

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$ROOT/macos/Info.plist" "$APP/Contents/Info.plist"
cp "$RELEASE_DIR/JarvisCodeDesktop" "$APP/Contents/MacOS/JarvisCodeDesktop"
cp -R "$RELEASE_DIR/JarvisCodeDesktop_JarvisCodeApp.bundle" "$APP/Contents/Resources/"
chmod +x "$APP/Contents/MacOS/JarvisCodeDesktop"

if command -v codesign >/dev/null 2>&1; then
  codesign --force --deep --sign - "$APP"
fi

"$ROOT/scripts/verify-macos-bundle.sh" "$APP"
printf 'Built %s\n' "$APP"
