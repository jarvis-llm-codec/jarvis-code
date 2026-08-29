# CLI RPC → GUI Capability Matrix

`cli-rpc-to-gui.json` is generated evidence, not a manually maintained roadmap.
It enumerates every `RpcCommand` from the Jarvis Code RPC source and classifies it against the checked-in Host Contract and macOS `RuntimeSupervisor`.

- `direct`: the GUI has a concrete host command and the native supervisor writes the corresponding RPC command.
- `planned`: an RPC command exists but no direct GUI control is implemented yet.
- `unavailable`: the generator cannot identify a currently planned GUI surface.

Regenerate it from the exact installed Jarvis Code engine source:

```bash
JARVIS_RPC_SOURCE=/absolute/path/to/pi/packages/coding-agent/src/modes/rpc/rpc-types.ts \
  npm run generate:capability-matrix
```

Run `npm run test:capability-matrix` to verify parser boundaries, host-contract evidence, and runtime evidence. The JSON includes SHA-256 digests of all three source inputs so a review can detect stale generation.
