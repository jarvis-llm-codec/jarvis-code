import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildCapabilityMatrix } from "./generate-capability-matrix.mjs";

const rpcSource = `
export type RpcCommand =
  | { id?: string; type: "prompt"; message: string; streamingBehavior?: "steer" | "followUp" }
  | { id?: string; type: "steer"; message: string }
  | { id?: string; type: "follow_up"; message: string }
  | { id?: string; type: "abort" }
  | { id?: string; type: "get_state" }
  | { id?: string; type: "set_model"; provider: string; modelId: string }
  | { id?: string; type: "cycle_model" }
  | { id?: string; type: "get_available_models" }
  | { id?: string; type: "set_thinking_level"; level: string }
  | { id?: string; type: "cycle_thinking_level" }
  | { id?: string; type: "switch_session"; sessionPath: string }
  | { id?: string; type: "get_messages" }
  | { id?: string; type: "set_session_name"; name: string }
  | { id?: string; type: "compact" }
  | { id?: string; type: "set_auto_retry"; enabled: boolean }
  | { id?: string; type: "abort_retry" }
  | { id?: string; type: "export_html"; outputPath?: string }
  | { id?: string; type: "get_commands" };
`;

const hostContractSource = `
export const HOST_CONTRACT_VERSION = 7 as const;
export type PromptDelivery = "followUp" | "steer";
export type HostCommand =
  | { type: "runtime.start" }
  | { type: "runtime.prompt"; delivery?: PromptDelivery }
  | { type: "runtime.abort" }
  | { type: "runtime.settings.refresh" }
  | { type: "runtime.settings.setModel" }
  | { type: "runtime.settings.cycleModel" }
  | { type: "runtime.settings.setThinkingLevel" }
  | { type: "runtime.settings.cycleThinkingLevel" }
  | { type: "thread.create" }
  | { type: "runtime.retry.setAuto" }
  | { type: "runtime.retry.abort" }
  | { type: "runtime.compact" }
  | { type: "runtime.bash" }
  | { type: "runtime.bash.abort" }
  | { type: "runtime.stats.refresh" }
  | { type: "runtime.exportHtml" }
  | { type: "runtime.commands.refresh" };
`;

const runtimeSupervisorSource = `
try write(["type": "switch_session"])
try write(["type": "get_state"])
try write(["type": "get_messages"])
try write(["type": "get_available_models"])
try write(["type": "set_model"])
try write(["type": "cycle_model"])
try write(["type": "set_thinking_level"])
try write(["type": "cycle_thinking_level"])
try write(["type": "set_session_name"])
try write(["type": "prompt"])
payload["streamingBehavior"] = (delivery ?? .followUp).rawValue
try write(["type": "abort"])
try write(["type": "set_auto_retry"])
try write(["type": "abort_retry"])
try write(["type": "compact"])
try write(["type": "bash"])
try write(["type": "abort_bash"])
try write(["type": "get_session_stats"])
try write(["type": "export_html"])
try write(["type": "get_commands"])
`;

test("buildCapabilityMatrix classifies exact and richer-equivalent RPC capabilities", () => {
  const matrix = buildCapabilityMatrix({ rpcSource, hostContractSource, runtimeSupervisorSource });

  assert.equal(matrix.schemaVersion, 2);
  assert.equal(matrix.hostContractVersion, 7);
  assert.equal(matrix.rpcCommandCount, 18);
  assert.deepEqual(matrix.capabilities.map((capability) => capability.rpcCommand), [
    "prompt",
    "steer",
    "follow_up",
    "abort",
    "get_state",
    "set_model",
    "cycle_model",
    "get_available_models",
    "set_thinking_level",
    "cycle_thinking_level",
    "switch_session",
    "get_messages",
    "set_session_name",
    "compact",
    "set_auto_retry",
    "abort_retry",
    "export_html",
    "get_commands",
  ]);
  assert.deepEqual(
    matrix.capabilities.filter((capability) => capability.status === "direct").map((capability) => capability.rpcCommand),
    [
      "prompt",
      "steer",
      "follow_up",
      "abort",
      "get_state",
      "set_model",
      "cycle_model",
      "get_available_models",
      "set_thinking_level",
      "cycle_thinking_level",
      "switch_session",
      "get_messages",
      "set_session_name",
      "compact",
      "set_auto_retry",
      "abort_retry",
      "export_html",
      "get_commands",
    ],
  );
  assert.deepEqual(matrix.capabilities.find((capability) => capability.rpcCommand === "get_commands"), {
    rpcCommand: "get_commands",
    status: "direct",
    mappingKind: "exact",
    hostCommands: ["runtime.commands.refresh"],
    runtimeCommands: ["get_commands"],
    runtimeEvidence: true,
  });
  assert.deepEqual(matrix.capabilities.find((capability) => capability.rpcCommand === "steer"), {
    rpcCommand: "steer",
    status: "direct",
    mappingKind: "richer-equivalent",
    hostCommands: ["runtime.prompt"],
    runtimeCommands: ["prompt"],
    runtimeEvidence: true,
  });
  assert.deepEqual(matrix.capabilities.find((capability) => capability.rpcCommand === "follow_up"), {
    rpcCommand: "follow_up",
    status: "direct",
    mappingKind: "richer-equivalent",
    hostCommands: ["runtime.prompt"],
    runtimeCommands: ["prompt"],
    runtimeEvidence: true,
  });
  assert.deepEqual(matrix.capabilities.find((capability) => capability.rpcCommand === "cycle_model"), {
    rpcCommand: "cycle_model",
    status: "direct",
    mappingKind: "exact",
    hostCommands: ["runtime.settings.cycleModel"],
    runtimeCommands: ["cycle_model"],
    runtimeEvidence: true,
  });
  assert.deepEqual(matrix.capabilities.find((capability) => capability.rpcCommand === "cycle_thinking_level"), {
    rpcCommand: "cycle_thinking_level",
    status: "direct",
    mappingKind: "exact",
    hostCommands: ["runtime.settings.cycleThinkingLevel"],
    runtimeCommands: ["cycle_thinking_level"],
    runtimeEvidence: true,
  });
  assert.deepEqual(matrix.capabilities.find((capability) => capability.rpcCommand === "compact"), {
    rpcCommand: "compact",
    status: "direct",
    mappingKind: "exact",
    hostCommands: ["runtime.compact"],
    runtimeCommands: ["compact"],
    runtimeEvidence: true,
  });
});

test("buildCapabilityMatrix rejects a direct mapping whose host or runtime evidence is absent", () => {
  assert.throws(
    () => buildCapabilityMatrix({
      rpcSource,
      hostContractSource: hostContractSource.replace('  | { type: "runtime.abort" }\n', ""),
      runtimeSupervisorSource,
    }),
    /runtime\.abort/,
  );
});

test("buildCapabilityMatrix rejects richer-equivalent mappings without delivery evidence", () => {
  assert.throws(
    () => buildCapabilityMatrix({
      rpcSource: rpcSource.replace('; streamingBehavior?: "steer" | "followUp"', ""),
      hostContractSource,
      runtimeSupervisorSource,
    }),
    /steer.*RPC prompt delivery evidence/,
  );
  assert.throws(
    () => buildCapabilityMatrix({
      rpcSource,
      hostContractSource: hostContractSource.replace("; delivery?: PromptDelivery", ""),
      runtimeSupervisorSource,
    }),
    /steer.*HostContract delivery evidence/,
  );
  assert.throws(
    () => buildCapabilityMatrix({
      rpcSource,
      hostContractSource,
      runtimeSupervisorSource: runtimeSupervisorSource.replace(
        'payload["streamingBehavior"] = (delivery ?? .followUp).rawValue\n',
        "",
      ),
    }),
    /steer.*RuntimeSupervisor delivery evidence/,
  );
});

test("buildCapabilityMatrix recognizes RuntimeSupervisor commands when type is not the first field", () => {
  const matrix = buildCapabilityMatrix({
    rpcSource,
    hostContractSource,
    runtimeSupervisorSource: runtimeSupervisorSource.replace(
      'try write(["type": "get_state"])',
      'try write(["id": "state-1", "type": "get_state"])',
    ),
  });

  assert.equal(matrix.capabilities.find((capability) => capability.rpcCommand === "get_state")?.status, "direct");
});

test("buildCapabilityMatrix reads only the RpcCommand declaration, not later response unions", () => {
  const matrix = buildCapabilityMatrix({
    rpcSource: `${rpcSource}\n// ============================================================================\nexport type RpcResponse =\n  | { id?: string; type: "prompt" };\n`,
    hostContractSource,
    runtimeSupervisorSource,
  });

  assert.equal(matrix.rpcCommandCount, 18);
});

test("committed capability evidence matches the local host contract and runtime supervisor", () => {
  const localHostContract = readFileSync("src/contracts/host-contract.ts", "utf8");
  const localRuntimeSupervisor = readFileSync("macos/Sources/JarvisCodeApp/RuntimeSupervisor.swift", "utf8");
  const committed = JSON.parse(readFileSync("docs/capabilities/cli-rpc-to-gui.json", "utf8"));
  const hash = (source) => createHash("sha256").update(source).digest("hex");

  assert.equal(committed.schemaVersion, 2);
  assert.equal(committed.hostContractVersion, 10);
  assert.equal(committed.sourceHashes.hostContract, hash(localHostContract));
  assert.equal(committed.sourceHashes.runtimeSupervisor, hash(localRuntimeSupervisor));
  assert.deepEqual(
    committed.capabilities.find((capability) => capability.rpcCommand === "get_fork_messages"),
    {
      rpcCommand: "get_fork_messages",
      status: "direct",
      mappingKind: "exact",
      hostCommands: ["runtime.forkMessages"],
      runtimeCommands: ["get_fork_messages"],
      runtimeEvidence: true,
    },
  );
  for (const rpcCommand of ["steer", "follow_up"]) {
    assert.deepEqual(
      committed.capabilities.find((capability) => capability.rpcCommand === rpcCommand),
      {
        rpcCommand,
        status: "direct",
        mappingKind: "richer-equivalent",
        hostCommands: ["runtime.prompt"],
        runtimeCommands: ["prompt"],
        runtimeEvidence: true,
      },
    );
  }
});
