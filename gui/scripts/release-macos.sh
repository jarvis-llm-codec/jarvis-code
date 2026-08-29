#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$ROOT/artifacts/Jarvis Code.app"
RELEASE_DIR="${RELEASE_DIR:-$ROOT/artifacts/release}"
VERSION="${RELEASE_VERSION:-$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$ROOT/macos/Info.plist")}"
BUILD="${RELEASE_BUILD:-$(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' "$ROOT/macos/Info.plist")}"
IDENTITY="${DEVELOPER_ID_APPLICATION:-}"
NOTARY_PROFILE="${NOTARY_PROFILE:-jarvis-code}"
DMG="$RELEASE_DIR/Jarvis-Code-$VERSION-$BUILD.dmg"
ZIP="$RELEASE_DIR/Jarvis-Code-$VERSION-$BUILD.zip"

fail() { printf 'Release blocked: %s\n' "$1" >&2; exit 2; }
command -v codesign >/dev/null || fail 'codesign is required'
command -v hdiutil >/dev/null || fail 'hdiutil is required'
command -v ditto >/dev/null || fail 'ditto is required'
command -v xcrun >/dev/null || fail 'xcrun is required'
[[ -n "$IDENTITY" ]] || fail 'set DEVELOPER_ID_APPLICATION to a Developer ID Application identity'
security find-identity -v -p codesigning | grep -F "$IDENTITY" >/dev/null || fail "signing identity not found: $IDENTITY"

cd "$ROOT"
npm run macos:package
rm -rf "$RELEASE_DIR"
mkdir -p "$RELEASE_DIR"

codesign --deep --force --options runtime --timestamp --sign "$IDENTITY" "$APP"
codesign --verify --deep --strict --verbose=2 "$APP"
spctl --assess --type execute --verbose=2 "$APP" || true

ditto -c -k --sequesterRsrc --keepParent "$APP" "$ZIP"
hdiutil create -volname "Jarvis Code $VERSION" -srcfolder "$APP" -ov -format UDZO "$DMG"

command -v xcrun >/dev/null
xcrun notarytool history --keychain-profile "$NOTARY_PROFILE" >/dev/null 2>&1 || fail "notarytool profile unavailable: $NOTARY_PROFILE"
xcrun notarytool submit "$DMG" --keychain-profile "$NOTARY_PROFILE" --wait
xcrun stapler staple "$APP"
xcrun stapler validate "$APP"
spctl --assess --type execute --verbose=2 "$APP"

printf 'Release ready:\n  app: %s\n  dmg: %s\n  zip: %s\n' "$APP" "$DMG" "$ZIP"
