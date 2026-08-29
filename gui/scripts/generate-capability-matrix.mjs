import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIRECT_MAPPINGS = new Map([
  ["prompt", { hostCommands: ["runtime.prompt"], runtimeCommands: ["prompt"], mappingKind: "exact" }],
  ["steer", { hostCommands: ["runtime.prompt"], runtimeCommands: ["prompt"], mappingKind: "richer-equivalent", requiresPromptDelivery: true }],
  ["follow_up", { hostCommands: ["runtime.prompt"], runtimeCommands: ["prompt"], mappingKind: "richer-equivalent", requiresPromptDelivery: true }],
  ["abort", { hostCommands: ["runtime.abort"], runtimeCommands: ["abort"], mappingKind: "exact" }],
  ["get_state", { hostCommands: ["runtime.settings.refresh"], runtimeCommands: ["get_state"], mappingKind: "exact" }],
  ["set_model", { hostCommands: ["runtime.settings.setModel"], runtimeCommands: ["set_model"], mappingKind: "exact" }],
  ["cycle_model", { hostCommands: ["runtime.settings.cycleModel"], runtimeCommands: ["cycle_model"], mappingKind: "exact" }],
  ["get_available_models", { hostCommands: ["runtime.settings.refresh"], runtimeCommands: ["get_available_models"], mappingKind: "exact" }],
  ["set_thinking_level", { hostCommands: ["runtime.settings.setThinkingLevel"], runtimeCommands: ["set_thinking_level"], mappingKind: "exact" }],
  ["cycle_thinking_level", { hostCommands: ["runtime.settings.cycleThinkingLevel"], runtimeCommands: ["cycle_thinking_level"], mappingKind: "exact" }],
  ["switch_session", { hostCommands: ["runtime.start"], runtimeCommands: ["switch_session"], mappingKind: "exact" }],
  ["get_messages", { hostCommands: ["runtime.start"], runtimeCommands: ["get_messages"], mappingKind: "exact" }],
  ["set_session_name", { hostCommands: ["runtime.prompt"], runtimeCommands: ["set_session_name"], mappingKind: "richer-equivalent" }],
  ["set_auto_retry", { hostCommands: ["runtime.retry.setAuto"], runtimeCommands: ["set_auto_retry"], mappingKind: "exact" }],
  ["abort_retry", { hostCommands: ["runtime.retry.abort"], runtimeCommands: ["abort_retry"], mappingKind: "exact" }],
  ["set_steering_mode", { hostCommands: ["runtime.queue.setSteeringMode"], runtimeCommands: ["set_steering_mode"], mappingKind: "exact" }],
  ["set_follow_up_mode", { hostCommands: ["runtime.queue.setFollowUpMode"], runtimeCommands: ["set_follow_up_mode"], mappingKind: "exact" }],
  ["set_auto_compaction", { hostCommands: ["runtime.compaction.setAuto"], runtimeCommands: ["set_auto_compaction"], mappingKind: "exact" }],
  ["compact", { hostCommands: ["runtime.compact"], runtimeCommands: ["compact"], mappingKind: "exact" }],
  ["bash", { hostCommands: ["runtime.bash"], runtimeCommands: ["bash"], mappingKind: "exact" }],
  ["abort_bash", { hostCommands: ["runtime.bash.abort"], runtimeCommands: ["abort_bash"], mappingKind: "exact" }],
  ["get_session_stats", { hostCommands: ["runtime.stats.refresh"], runtimeCommands: ["get_session_stats"], mappingKind: "exact" }],
  ["new_session", { hostCommands: ["runtime.newSession"], runtimeCommands: ["new_session"], mappingKind: "exact" }],
  ["clone", { hostCommands: ["runtime.clone"], runtimeCommands: ["clone"], mappingKind: "exact" }],
  ["fork", { hostCommands: ["runtime.fork"], runtimeCommands: ["fork"], mappingKind: "exact" }],
  ["get_fork_messages", { hostCommands: ["runtime.forkMessages"], runtimeCommands: ["get_fork_messages"], mappingKind: "exact" }],
  ["get_last_assistant_text", { hostCommands: ["runtime.lastAssistantText.refresh"], runtimeCommands: ["get_last_assistant_text"], mappingKind: "exact" }],
  ["get_commands", { hostCommands: ["runtime.commands.refresh"], runtimeCommands: ["get_commands"], mappingKind: "exact" }],
  ["export_html", { hostCommands: ["runtime.exportHtml"], runtimeCommands: ["export_html"], mappingKind: "exact" }],
]);

const PLANNED_COMMANDS = new Set([
  "new_session",
  "set_follow_up_mode",
]);

function extractRpcCommands(source) {
  const declarationStart = source.indexOf("export type RpcCommand =");
  if (declarationStart === -1) throw new Error("RpcCommand declaration was not found.");
  const declarationEnd = source.indexOf("// ============================================================================", declarationStart);
  const commandBlock = source.slice(declarationStart, declarationEnd === -1 ? undefined : declarationEnd);
  const commands = [];
  const commandPattern = /^\s*\|\s*\{\s*id\?:\s*string;\s*type:\s*"([^"]+)"/gm;
  for (const match of commandBlock.matchAll(commandPattern)) commands.push(match[1]);
  if (commands.length === 0) throw new Error("No RpcCommand variants were found.");
  if (new Set(commands).size !== commands.length) throw new Error("RpcCommand variants contain duplicate command names.");
  return commands;
}

function extractHostContractVersion(source) {
  const match = source.match(/HOST_CONTRACT_VERSION\s*=\s*(\d+)/);
  if (!match) throw new Error("HOST_CONTRACT_VERSION was not found.");
  return Number(match[1]);
}

function extractHostCommands(source) {
  const declarationStart = source.indexOf("export type HostCommand =");
  if (declarationStart === -1) throw new Error("HostCommand declaration was not found.");
  const declarationEnd = source.indexOf("type DistributiveOmit", declarationStart);
  const hostCommandBlock = source.slice(declarationStart, declarationEnd === -1 ? undefined : declarationEnd);
  return new Set([...hostCommandBlock.matchAll(/type:\s*"([^"]+)"/g)].map((match) => match[1]));
}

function runtimeWritesCommand(source, command) {
  return new RegExp(`"type"\\s*:\\s*"${command}"`).test(source);
}

function hasRpcPromptDeliveryEvidence(source) {
  return /type:\s*"prompt"[^}]*streamingBehavior\?:\s*"steer"\s*\|\s*"followUp"/.test(source);
}

function hasHostPromptDeliveryEvidence(source) {
  return /type PromptDelivery\s*=\s*"followUp"\s*\|\s*"steer"/.test(source)
    && /type:\s*"runtime\.prompt"[^}]*delivery\?:\s*PromptDelivery/.test(source);
}

function hasRuntimePromptDeliveryEvidence(source) {
  return /["']streamingBehavior["']/.test(source);
}

function sourceHash(source) {
  return createHash("sha256").update(source).digest("hex");
}

export function buildCapabilityMatrix({ rpcSource, hostContractSource, runtimeSupervisorSource }) {
  const commands = extractRpcCommands(rpcSource);
  const hostCommands = extractHostCommands(hostContractSource);
  const hostContractVersion = extractHostContractVersion(hostContractSource);

  const capabilities = commands.map((rpcCommand) => {
    const mapping = DIRECT_MAPPINGS.get(rpcCommand);
    if (mapping) {
      for (const hostCommand of mapping.hostCommands) {
        if (!hostCommands.has(hostCommand)) {
          throw new Error(`Direct RPC mapping for ${rpcCommand} requires HostCommand ${hostCommand}.`);
        }
      }
      for (const runtimeCommand of mapping.runtimeCommands) {
        if (!runtimeWritesCommand(runtimeSupervisorSource, runtimeCommand)) {
          throw new Error(`Direct RPC mapping for ${rpcCommand} lacks RuntimeSupervisor evidence for ${runtimeCommand}.`);
        }
      }
      if (mapping.requiresPromptDelivery && !hasRpcPromptDeliveryEvidence(rpcSource)) {
        throw new Error(`Direct RPC mapping for ${rpcCommand} lacks RPC prompt delivery evidence.`);
      }
      if (mapping.requiresPromptDelivery && !hasHostPromptDeliveryEvidence(hostContractSource)) {
        throw new Error(`Direct RPC mapping for ${rpcCommand} lacks HostContract delivery evidence.`);
      }
      if (mapping.requiresPromptDelivery && !hasRuntimePromptDeliveryEvidence(runtimeSupervisorSource)) {
        throw new Error(`Direct RPC mapping for ${rpcCommand} lacks RuntimeSupervisor delivery evidence.`);
      }
      return {
        rpcCommand,
        status: "direct",
        mappingKind: mapping.mappingKind,
        hostCommands: mapping.hostCommands,
        runtimeCommands: mapping.runtimeCommands,
        runtimeEvidence: true,
      };
    }

    return {
      rpcCommand,
      status: PLANNED_COMMANDS.has(rpcCommand) ? "planned" : "unavailable",
      mappingKind: null,
      hostCommands: [],
      runtimeCommands: [],
      runtimeEvidence: runtimeWritesCommand(runtimeSupervisorSource, rpcCommand),
    };
  });

  return {
    schemaVersion: 2,
    hostContractVersion,
    rpcCommandCount: commands.length,
    sourceHashes: {
      rpc: sourceHash(rpcSource),
      hostContract: sourceHash(hostContractSource),
      runtimeSupervisor: sourceHash(runtimeSupervisorSource),
    },
    capabilities,
  };
}

function argumentValue(args, name) {
  const index = args.indexOf(name);
  if (index === -1 || !args[index + 1]) throw new Error(`Missing required argument: ${name}`);
  return args[index + 1];
}

async function main() {
  const args = process.argv.slice(2);
  const rpcPath = argumentValue(args, "--rpc-source");
  const hostContractPath = argumentValue(args, "--host-contract");
  const runtimeSupervisorPath = argumentValue(args, "--runtime-supervisor");
  const outputPath = argumentValue(args, "--output");
  const [rpcSource, hostContractSource, runtimeSupervisorSource] = await Promise.all([
    readFile(rpcPath, "utf8"),
    readFile(hostContractPath, "utf8"),
    readFile(runtimeSupervisorPath, "utf8"),
  ]);
  const matrix = buildCapabilityMatrix({ rpcSource, hostContractSource, runtimeSupervisorSource });
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(matrix, null, 2)}\n`);
  console.log(`Generated ${outputPath}: ${matrix.rpcCommandCount} RPC commands, host contract v${matrix.hostContractVersion}.`);
}

const invokedPath = process.argv[1] && path.resolve(process.argv[1]);
if (invokedPath === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
