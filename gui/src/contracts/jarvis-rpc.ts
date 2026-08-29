export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

export interface JarvisRpcEvent {
  type: string;
  [key: string]: unknown;
}

export interface JarvisMessageUpdateEvent extends JarvisRpcEvent {
  type: "message_update";
  assistantMessageEvent?: {
    type?: string;
    delta?: string;
    partial?: unknown;
    [key: string]: unknown;
  };
  message?: unknown;
}

export interface JarvisToolStartEvent extends JarvisRpcEvent {
  type: "tool_execution_start";
  toolCallId: string;
  toolName: string;
  args?: unknown;
}

export interface JarvisToolEndEvent extends JarvisRpcEvent {
  type: "tool_execution_end";
  toolCallId: string;
  toolName: string;
  result?: unknown;
  isError?: boolean;
}

export function isJarvisRpcEvent(value: unknown): value is JarvisRpcEvent {
  return typeof value === "object" && value !== null && typeof Reflect.get(value, "type") === "string";
}
