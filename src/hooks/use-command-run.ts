import type { ToolUIPart } from "ai";
import { useCallback, useSyncExternalStore } from "react";

import {
  type ExecuteCommandLiveState,
  type ExecuteCommandOutput,
  getExecuteCommandLiveState,
  moveCommandToBackground,
  stopExecuteCommand,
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
    skipped: output.skipped,
    stopped: output.stopped ?? (liveState.stopRequested ? true : undefined),
    background: output.background,
    error: output.error,
  };
}

function getTerminalOutput(
  output: ExecuteCommandOutput,
  liveState: ExecuteCommandLiveState | undefined,
) {
  if (liveState) return { text: liveState.terminalText, totalLength: liveState.terminalLength };
  const text = output.stdout + output.stderr;
  return { text, totalLength: text.length };
}

function getStatusText(
  part: ToolUIPart,
  output: ExecuteCommandOutput,
  isBackgrounded: boolean,
  isPending: boolean,
  isInterrupted: boolean,
) {
  if (isBackgrounded) return "Running in background";
  if (part.state === "output-error") {
    return part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL ? "Cancelled" : "Error";
  }
  if (isPending) return "Running";
  if (isInterrupted) return "Interrupted";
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
  const isActive = liveState !== undefined && liveState.status !== "completed";
  const isBackgrounded = isActive && liveState.isBackground;
  const isInterrupted = !!output.background && !output.background.endedAt && !liveState;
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
    isBackgrounded,
    isRunning: isPending || isBackgrounded,
    statusText: getStatusText(part, output, isBackgrounded, isPending, isInterrupted),
    controls: isActive
      ? {
          kind: "command" as const,
          startedAt: liveState.startedAt,
          onStop: () => stopExecuteCommand(callId),
          onMoveToBackground:
            liveState.status === "running" && liveState.canMoveToBackground
              ? () => moveCommandToBackground(callId)
              : undefined,
        }
      : undefined,
    errorText,
  };
}
