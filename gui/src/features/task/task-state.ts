import type { JarvisRpcEvent } from "../../contracts/jarvis-rpc";
import type {
  ApprovalPolicy,
  ForkMessage,
  ProjectSummary,
  RuntimeCommand,
  RuntimeRetrySnapshot,
  RuntimeStatsSnapshot,
  RuntimeLastAssistantTextSnapshot,
  RuntimeStatus,
  ThreadSummary,
} from "../../contracts/host-contract";

export type SelectedProject = ProjectSummary;

export interface RuntimeState {
  status: RuntimeStatus;
  detail?: string;
  retry: RuntimeRetrySnapshot;
}

interface TimelineBase {
  id: string;
  raw?: unknown;
}

export interface UserTimelineItem extends TimelineBase {
  kind: "user";
  text: string;
  forkEntryId?: string;
}

export interface AssistantTimelineItem extends TimelineBase {
  kind: "assistant";
  text: string;
  status: "streaming" | "complete";
}

export interface ToolTimelineItem extends TimelineBase {
  kind: "tool";
  toolName: string;
  status: "running" | "succeeded" | "failed";
  args?: unknown;
  result?: unknown;
}

export interface ApprovalTimelineItem extends TimelineBase {
  kind: "approval";
  requestId: string;
  method: string;
  title: string;
  message?: string;
  status: "pending" | "answered";
  resolution?: {
    policy: ApprovalPolicy;
    decision: "approved" | "declined" | "cancelled";
  };
  raw: JarvisRpcEvent;
}

export interface ErrorTimelineItem extends TimelineBase {
  kind: "error";
  text: string;
  recoverable: boolean;
}

export type TimelineItem =
  | UserTimelineItem
  | AssistantTimelineItem
  | ToolTimelineItem
  | ApprovalTimelineItem
  | ErrorTimelineItem;

export interface Diagnostic {
  id: string;
  level: "info" | "warning" | "error";
  message: string;
  raw?: unknown;
}

export interface TaskState {
  hostReady: boolean;
  projects: ProjectSummary[];
  threads: ThreadSummary[];
  project: SelectedProject | null;
  thread: ThreadSummary | null;
  runtime: RuntimeState;
  stats: RuntimeStatsSnapshot | null;
  statsUpdatedAt: number | null;
  lastAssistantText: RuntimeLastAssistantTextSnapshot | null;
  forkMessages: ForkMessage[];
  runtimeCommands: RuntimeCommand[];
  steering: string[];
  followUps: string[];
  timeline: TimelineItem[];
  diagnostics: Diagnostic[];
  activeAssistantId: string | null;
  sequence: number;
}
