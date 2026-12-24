import type { ToolUIPart } from "ai";
import { useCallback, useSyncExternalStore } from "react";

import {
  type ExecuteCommandLiveState,
  type ExecuteCommandOutput,
  getExecuteCommandLiveState,
  subscribeExecuteCommandLiveState,
} from "@/lib/ai/tools/executeCommand";
import { TOOL_CANCELLED_BY_USER_SYMBOL } from "@/lib/constants";

interface ExecuteCommandInput {
  actionLabel?: string;
  command: string;
  timeoutMs?: number;
}

const EMPTY_OUTPUT: ExecuteCommandOutput = {
  stdout: "",
  stderr: "",
  exitCode: null,
  signal: null,
  timedOut: false,
};

function mergeOutput(
  output: ExecuteCommandOutput,
  liveState: ExecuteCommandLiveState | undefined,
): ExecuteCommandOutput {
  if (!liveState) return output;
  return {
    stdout: liveState.stdout,
    stderr: liveState.stderr,
    exitCode: output.exitCode ?? liveState.exitCode,
    signal: output.signal ?? liveState.signal,
    timedOut: output.timedOut || liveState.timedOut,
    skipped: output.skipped ?? liveState.skipRequested,
    stopped:
      output.stopped ?? (liveState.stopRequested && !liveState.skipRequested ? true : undefined),
    error: output.error,
  };
}

export interface TerminalOutput {
  source: "live" | "saved";
  text: string;
  totalLength: number;
}

function getTerminalOutput(
  output: ExecuteCommandOutput,
  liveState: ExecuteCommandLiveState | undefined,
): TerminalOutput {
  if (liveState) {
    return {
      source: "live",
      text: liveState.terminalText,
      totalLength: liveState.terminalLength,
    };
  }
  const text = output.stdout + output.stderr;
  return { source: "saved", text, totalLength: text.length };
}

function getStatusText(
  part: ToolUIPart,
  output: ExecuteCommandOutput,
  isBackgrounded: boolean,
  isPending: boolean,
) {
  if (isBackgrounded) return "Backgrounded";
  if (part.state === "output-error") {
    return part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL ? "Cancelled" : "Error";
  }
  if (isPending) return "Running";
  if (output.timedOut) return "Timed out";
  if (output.stopped) return "Stopped";
  if (output.skipped) return "Skipped";
  if (output.exitCode) return `Exit code ${output.exitCode}`;
  return output.error ? "Error" : "Finished";
}

export function useCommandRun(part: ToolUIPart) {
  const callId = part.toolCallId;
  const subscribe = useCallback(
    (listener: () => void) => subscribeExecuteCommandLiveState(callId, listener),
    [callId],
  );
  const liveState = useSyncExternalStore(subscribe, () => getExecuteCommandLiveState(callId));

  const input = part.input as ExecuteCommandInput | undefined;
  const output = mergeOutput(
    (part.output as ExecuteCommandOutput | undefined) ?? EMPTY_OUTPUT,
    liveState,
  );
  const isBackgrounded = liveState?.status === "skipped-running";
  const isPending =
    part.state === "input-available" ||
    part.state === "approval-responded" ||
    (part.state === "output-available" && part.preliminary === true);
  const errorText =
    part.state === "output-error" && part.errorText !== TOOL_CANCELLED_BY_USER_SYMBOL
      ? part.errorText
      : output.error;

  return {
    command: input?.command || "unknown command",
    actionLabel:
      typeof input?.actionLabel === "string" ? input.actionLabel.trim() || undefined : undefined,
    output,
    terminalOutput: getTerminalOutput(output, liveState),
    liveState,
    isBackgrounded,
    isRunning: isPending || isBackgrounded,
    statusText: getStatusText(part, output, isBackgrounded, isPending),
    errorText,
  };
}
