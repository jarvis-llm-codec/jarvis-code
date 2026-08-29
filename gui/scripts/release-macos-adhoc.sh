#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$ROOT/artifacts/Jarvis Code.app"
RELEASE_DIR="${RELEASE_DIR:-$ROOT/artifacts/release}"
VERSION="${RELEASE_VERSION:-$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$ROOT/macos/Info.plist")}"
BUILD="${RELEASE_BUILD:-$(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' "$ROOT/macos/Info.plist")}"
DMG="$RELEASE_DIR/Jarvis-Code-$VERSION-$BUILD-adhoc.dmg"
ZIP="$RELEASE_DIR/Jarvis-Code-$VERSION-$BUILD-adhoc.zip"

fail() { printf 'Ad-hoc release blocked: %s\n' "$1" >&2; exit 2; }
command -v codesign >/dev/null || fail 'codesign is required'
command -v hdiutil >/dev/null || fail 'hdiutil is required'
command -v ditto >/dev/null || fail 'ditto is required'

cd "$ROOT"
npm run macos:package
rm -rf "$RELEASE_DIR"
mkdir -p "$RELEASE_DIR"

# Re-sign explicitly with the local ad-hoc identity. This is not notarized.
codesign --deep --force --sign - "$APP"
codesign --verify --deep --strict --verbose=2 "$APP"

 ditto -c -k --sequesterRsrc --keepParent "$APP" "$ZIP"
hdiutil create -volname "Jarvis Code $VERSION" -srcfolder "$APP" -ov -format UDZO "$DMG"

cat <<EOF
Ad-hoc release ready (not notarized):
  app: $APP
  dmg: $DMG
  zip: $ZIP

Gatekeeper instructions for users:
  1. Open the DMG and drag Jarvis Code.app to Applications.
  2. Control-click the app and choose Open, then confirm Open.
  3. If blocked, open System Settings > Privacy & Security and choose Open Anyway.
  4. Only use this bypass when the artifact came from a trusted source.
EOF
