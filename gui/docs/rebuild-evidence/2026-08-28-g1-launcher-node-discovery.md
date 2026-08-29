# G1 launcher: node-discovery root cause + PATH augmentation fix

**Date:** 2026-08-28
**Branch:** `feature/ui-astryx-orca-shell`
**Fix commit:** `6313e37` fix(runtime): augment PATH so Finder-launched app discovers node (G1)
**Related:** matrix regen `28775df`; CLI parity (1.01.0) confirmed earlier this session

This is an evidence record, not a plan. It documents the actual G1 blocker, the
reproduction, the fix, and the verification gap that remains.

## Acceptance criteria (for this record)

- Identify why the packaged app fails to reach a real Jarvis runtime on a Finder launch.
- Distinguish a contract mismatch from an environment/discovery problem.
- Prove the fix against a reproduced Finder-launch environment.
- State what remains unverified.

## Root cause

The G1 gate (real host/runtime from a Finder launch) was **not** a contract
mismatch. RPC parity was already confirmed: CLI 1.01.0 fully backs the app's
`jarvis --mode rpc` NDJSON contract (26 commands, un-enveloped streaming events,
8-value thinking-level, space-form `--mode rpc`, LF framing).

The real blocker is macOS Finder PATH:

- A Finder-launched app inherits launchd's minimal PATH
  (`/usr/bin:/bin:/usr/sbin:/sbin`), which omits Homebrew and per-user bin dirs.
- The app's `RuntimeSupervisor.resolveLauncher()` correctly finds the installed
  launcher at `~/.local/share/jarvis-code/jarvis.sh` (absolute path), so
  executable discovery itself is fine on this machine.
- Inside `jarvis.sh`, **Python** is resolved with absolute-path fallbacks
  (`/opt/homebrew/bin/python3`, `/usr/local/bin/python3`), so it survives a
  minimal PATH. **node** is resolved from PATH only (the script prepends
  `$ROOT_DIR/node/bin` only when a bundled node exists, which this beta install
  does not). On this machine `node` is at `/usr/local/bin/node`, outside the
  Finder minimal PATH.

Net effect under a Finder launch: the sidecar (Python) starts, then the runtime
dies with `env: node: No such file or directory` (exit 127). The asymmetry
(Python has absolute fallbacks, node does not) is the crux.

## Reproduction (evidence)

Reproduced the Finder environment (minimal PATH + the app's runtime env vars
`TERM=dumb NO_COLOR=1 JARVIS_NATIVE_HOST=1`).

Before (Finder minimal PATH):

```text
$ printf '{"id":"probe-1","type":"get_state"}\n' | \
  env -i HOME="$HOME" PATH="/usr/bin:/bin:/usr/sbin:/sbin" \
    TERM=dumb NO_COLOR=1 JARVIS_NATIVE_HOST=1 \
    perl -e 'alarm 30; exec @ARGV' /bin/sh -c '~/.local/share/jarvis-code/jarvis.sh --mode rpc'
exit=127
stderr: [jarvis] port 8765 is busy; using sidecar port 8766
        env: node: No such file or directory
```

After (same env + the augmented PATH the fix produces —
`~/.local/share/jarvis-code/node/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:` then the minimal PATH):

```text
exit=0
stdout (real NDJSON stream):
  {"type":"extension_ui_request","id":"…","method":"setStatus","statusKey":"jarvis","statusText":"…JLC checking…"}
  {"type":"extension_ui_request","id":"…","method":"setStatus","statusKey":"jlc-chat-thinking","statusText":"medium"}
  {"type":"extension_ui_request","id":"…","method":"setStatus","statusKey":"jlc-chat-model"}
  {"type":"extension_ui_request","id":"…","method":"setStatus","statusKey":"jlc-subagent-model","statusText":"gpt-5.4-mini"}
stderr: [jarvis] port 8765 is busy; using sidecar port 8766
```

`node` resolves under the augmented PATH (`/usr/local/bin/node`, v25.8.2). The
runtime boots the JLC engine and sidecar and streams real events — the G1 core
path (discover → launch → real RPC stream) works in the reproduced Finder env.

## Fix

`macos/Sources/JarvisCodeApp/RuntimeSupervisor.swift`: before launching the
runtime process, set `environment["PATH"] = Self.augmentedPath(environment["PATH"])`.

`augmentedPath(_:)` prepends, in order and de-duped, the common toolchain dirs a
Finder launch does not inherit — `~/.local/share/jarvis-code/node/bin` (bundled
node if present), `/opt/homebrew/bin`, `/usr/local/bin`, `~/.local/bin` — while
preserving the inherited PATH as the tail so an explicit user PATH still wins.

A native probe in `macos/Verification/main.swift` asserts the prepend, de-dupe,
and tail-preservation behavior.

## Verification state

- **Reproduced / proven:** node discovery + real `jarvis --mode rpc` NDJSON
  stream under the minimal-PATH Finder environment (commands + output above).
- **Static verified:** TS side unaffected (`npm run typecheck` clean); 107/107
  vitest; capability matrix regenerated (only the `runtimeSupervisor` hash
  changed → no CLI/contract surface drift).
- **NOT verified in this session:** the Swift build and native probe did not run
  here — `swift build` is blocked by the session sandbox
  (`sandbox-exec: sandbox_apply: Operation not permitted`). The `augmentedPath`
  function's compilation and the probe execution must be confirmed in a
  build-capable environment.
- **Still open (full G1 acceptance):** launch the packaged `.app` from Finder in
  a clean environment and observe native `host.ready` → runtime discovery via
  this augmented PATH → real prompt/stream/stop/recover in the native window.
  Requires `npm run macos:build && npm run macos:package` outside the sandbox.

## Next gate / owner module

`RuntimeSupervisor` (launch/env). Next: packaged-Finder acceptance run in a
build-capable env; then UI-6 connects the shell to this proven runtime path.
