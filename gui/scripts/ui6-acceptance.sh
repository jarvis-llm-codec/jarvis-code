#!/usr/bin/env bash
#
# UI-6 acceptance runbook — connect the shell to the real host/runtime (G1→G3).
#
# Run this in a BUILD-CAPABLE environment (local macOS with Xcode Command Line
# Tools, OUTSIDE any nested sandbox). It cannot run where `swift build` is
# sandbox-blocked. It performs the automatable half (build → package → verify →
# native probes) and then prints the manual Finder-launch acceptance checklist,
# because observing the native window is a GUI step no script can assert.
#
# Usage:  bash scripts/ui6-acceptance.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

say() { printf '\n\033[1m== %s ==\033[0m\n' "$1"; }

say "0. Preflight: node/python discoverable (the G1 root cause)"
# The Finder launch inherits launchd's minimal PATH. RuntimeSupervisor.augmentedPath
# prepends the toolchain dirs; confirm the tools actually exist on this machine.
for tool in node python3; do
  if command -v "$tool" >/dev/null 2>&1; then
    printf '  %s -> %s (%s)\n' "$tool" "$(command -v "$tool")" "$("$tool" --version 2>&1 | head -1)"
  else
    printf '  WARNING: %s not found on PATH; the runtime will fail to launch.\n' "$tool"
  fi
done
JARVIS_SH="$HOME/.local/share/jarvis-code/jarvis.sh"
if [[ -x "$JARVIS_SH" ]]; then
  printf '  jarvis launcher -> %s (executable)\n' "$JARVIS_SH"
else
  printf '  NOTE: %s missing; RuntimeSupervisor will fall back to `/usr/bin/env jarvis`.\n' "$JARVIS_SH"
fi

say "1. Native contract probes (incl. PATH-augmentation / RPC framing)"
npm run macos:test

say "2. Swift build"
npm run macos:build

say "3. Package the .app"
npm run macos:package

say "4. Verify the bundle (plist / executable / signature / renderer entry)"
npm run macos:verify-bundle

APP="$ROOT/artifacts/Jarvis Code.app"
say "5. Manual Finder-launch acceptance (cannot be scripted)"
cat <<EOF
  Open the packaged app from FINDER (not from a shell — a shell launch inherits
  your interactive PATH and would hide the G1 issue this fix addresses):

    open "$APP"

  Then confirm, in the native window, the real host/runtime path:

    [ ] G1  native host emits host.ready (contractVersion 10, platform macos)
    [ ] G1  runtime discovered: ~/.local/share/jarvis-code/jarvis.sh launched;
            NO 'env: node: No such file or directory' in diagnostics
    [ ] G3  select/add a project -> create/select a thread -> Start runtime
    [ ] G3  send a prompt -> assistant text streams, tool activity renders
    [ ] G3  an approval request (if triggered) is answerable and auditable
    [ ] G3  Stop, then recover an interrupted thread without losing attribution
    [ ] G2  Settings -> change a supported setting -> returns to prior context
    [ ] G2  Worktree context shows read-only topology; returns to Conversation

  Capture: a screenshot of the native window in the ready + streaming states,
  and paste the diagnostics tail. Record results in a new
  docs/rebuild-evidence/<date>-ui6-finder-acceptance.md.

  If host.ready never arrives or node is not found, the fix in
  RuntimeSupervisor.augmentedPath did not take effect for this launch — check
  that the packaged binary is the rebuilt one and re-run from step 2.
EOF

say "Automatable half complete. Finish the manual checklist above to accept G1→G3."
