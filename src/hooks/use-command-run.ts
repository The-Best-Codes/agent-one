import type { ToolUIPart } from "ai";
import { useCallback, useSyncExternalStore } from "react";

import {
  type ExecuteCommandInput,
  type ExecuteCommandLiveState,
  type ExecuteCommandOutput,
  getExecuteCommandLiveState,
  moveCommandToBackground,
  stopExecuteCommand,
  subscribeExecuteCommandLiveState,
} from "@/lib/ai/tools/executeCommand";
import { TOOL_CANCELLED_BY_USER_SYMBOL } from "@/lib/constants";
import type { RunStatus } from "@/lib/run-status";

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
    error: output.error ?? liveState.error,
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

function getRunStatus(
  part: ToolUIPart,
  output: ExecuteCommandOutput,
  isBackgrounded: boolean,
  isPending: boolean,
  isInterrupted: boolean,
): RunStatus {
  if (isBackgrounded) {
    return {
      text: "Running in background",
      label: "In background",
      tone: "running",
      showsElapsed: true,
    };
  }
  if (part.state === "output-error") {
    return part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL
      ? { text: "Cancelled", label: "Cancelled", tone: "neutral" }
      : { text: "Error", label: "Error", tone: "error" };
  }
  if (isPending) return { text: "Running", label: "Running", tone: "running", showsElapsed: true };
  if (isInterrupted) return { text: "Interrupted", label: "Interrupted", tone: "neutral" };
  if (output.timedOut) return { text: "Timed out", label: "Timed out", tone: "neutral" };
  if (output.stopped) return { text: "Stopped", label: "Stopped", tone: "neutral" };
  if (output.skipped) return { text: "Skipped", label: "Skipped", tone: "neutral" };
  if (output.exitCode) {
    return {
      text: `Exit code ${output.exitCode}`,
      label: `Exit ${output.exitCode}`,
      tone: "error",
    };
  }
  if (output.signal) return { text: "Crashed", label: "Crashed", tone: "error" };
  return output.error
    ? { text: "Error", label: "Error", tone: "error" }
    : { text: "Finished", label: "Finished", tone: "success" };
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
    liveState?.status !== "completed" &&
    (part.state === "input-available" ||
      part.state === "approval-responded" ||
      (part.state === "output-available" && part.preliminary === true));
  const errorText =
    part.state === "output-error" && part.errorText !== TOOL_CANCELLED_BY_USER_SYMBOL
      ? part.errorText
      : output.error;
  const status = getRunStatus(part, output, isBackgrounded, isPending, isInterrupted);

  return {
    command: input?.command || "unknown command",
    actionLabel:
      typeof input?.actionLabel === "string" ? input.actionLabel.trim() || undefined : undefined,
    output,
    terminalOutput: getTerminalOutput(output, liveState),
    isBackgrounded,
    isRunning: isPending || isBackgrounded,
    status,
    statusText: status.text,
    startedAt: liveState?.startedAt,
    endedAt: liveState?.endedAt,
    controls: isActive
      ? {
          kind: "command" as const,
          startedAt: liveState.startedAt,
          onStop: () => void stopExecuteCommand(callId),
          onMoveToBackground:
            liveState.status === "running" && liveState.canMoveToBackground
              ? () => moveCommandToBackground(callId)
              : undefined,
        }
      : undefined,
    errorText,
  };
}
