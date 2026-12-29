import { isToolUIPart, type ToolUIPart, type UIMessage } from "ai";
import { useCallback, useSyncExternalStore } from "react";

import { type ChatApprovalHandler, useChatStatus } from "@/contexts/chat/chat-hooks";
import {
  getSubAgentLiveState,
  moveSubAgentToBackground,
  respondToSubAgentApproval,
  stopSubAgent,
  subscribeSubAgentLiveState,
  type SubAgentInput,
  type SubAgentLiveState,
  type SubAgentOutput,
} from "@/lib/ai/tools/subAgent";
import { TOOL_CANCELLED_BY_USER_SYMBOL } from "@/lib/constants";
import { selectPlural } from "@/lib/intl";
import type { RunStatus } from "@/lib/run-status";

const FINISHED_TEXT = "Subagent finished";

function getRunStatus(
  part: ToolUIPart,
  output: SubAgentOutput | undefined,
  liveState: SubAgentLiveState | null,
  errorText: string | undefined,
): RunStatus {
  if (part.state === "output-denied") {
    return { text: "Subagent denied", label: "Denied", tone: "neutral" };
  }
  if (part.state === "output-error") {
    return part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL
      ? { text: "Subagent cancelled", label: "Cancelled", tone: "neutral" }
      : { text: "Subagent error", label: "Error", tone: "error" };
  }
  if (liveState?.status === "waiting-approval") {
    return {
      text: selectPlural(liveState.pendingApprovalIds.length, {
        one: "Subagent waiting for approval",
        other: "Subagent waiting for approvals",
      }),
      label: "Needs approval",
      tone: "running",
    };
  }
  if (part.state === "approval-responded" && part.approval?.approved === false) {
    return { text: "Subagent denied", label: "Denied", tone: "neutral" };
  }
  if (liveState?.isBackground && liveState.status === "running") {
    return {
      text: "Subagent running in background",
      label: "In background",
      tone: "running",
      showsElapsed: true,
    };
  }
  if (output?.kind === "background" && !liveState) {
    return { text: "Subagent interrupted", label: "Interrupted", tone: "neutral" };
  }
  if (
    (output?.kind === "complete" && output.stopped) ||
    (liveState?.stopRequested && liveState.status === "completed")
  ) {
    return { text: "Subagent stopped", label: "Stopped", tone: "neutral" };
  }
  if (part.state === "output-available" && !part.preliminary) {
    return errorText
      ? { text: "Subagent error", label: "Error", tone: "error" }
      : { text: FINISHED_TEXT, label: "Finished", tone: "success" };
  }
  if (
    part.state === "output-available" ||
    part.state === "approval-responded" ||
    part.state === "input-available"
  ) {
    return { text: "Subagent running", label: "Running", tone: "running", showsElapsed: true };
  }
  return { text: "Preparing subagent", label: "Preparing", tone: "running" };
}

function getErrorText(
  part: ToolUIPart,
  output: SubAgentOutput | undefined,
  liveState: SubAgentLiveState | null,
) {
  if (part.state === "output-error") {
    return part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL ? undefined : part.errorText;
  }
  return output?.kind === "complete" ? output.error : liveState?.error;
}

function finishMessage(message: UIMessage, errorText: string): UIMessage {
  return {
    ...message,
    parts: message.parts.map((part) => {
      const isUnfinished =
        isToolUIPart(part) &&
        (part.state === "approval-requested" ||
          part.state === "input-streaming" ||
          part.state === "input-available" ||
          (part.state === "approval-responded" && part.approval.approved) ||
          (part.state === "output-available" && part.preliminary === true));
      return isUnfinished ? ({ ...part, state: "output-error", errorText } as ToolUIPart) : part;
    }),
  };
}

export function getSubagentMessage(part: ToolUIPart, liveState: SubAgentLiveState | null) {
  const output = part.output as SubAgentOutput | undefined;
  const message = liveState?.message ?? output?.message;
  const hasEnded = !liveState || liveState.status === "completed";
  return message && hasEnded
    ? finishMessage(message, getErrorText(part, output, liveState) ?? TOOL_CANCELLED_BY_USER_SYMBOL)
    : message;
}

export function useSubagentRun(part: ToolUIPart) {
  const callId = part.toolCallId;
  const { status: chatStatus } = useChatStatus();
  const subscribe = useCallback(
    (listener: () => void) => subscribeSubAgentLiveState(callId, listener),
    [callId],
  );
  const liveState = useSyncExternalStore(subscribe, () => getSubAgentLiveState(callId));
  const handleApproval = useCallback<ChatApprovalHandler>(
    async ({ id, approved, reason }) => respondToSubAgentApproval(callId, id, approved, reason),
    [callId],
  );

  const input = part.input as SubAgentInput | undefined;
  const output = part.output as SubAgentOutput | undefined;
  const errorText = getErrorText(part, output, liveState);
  const isChatBusy = chatStatus === "streaming" || chatStatus === "submitted";
  const isActive = liveState !== null && liveState.status !== "completed";
  const status = getRunStatus(part, output, liveState, errorText);
  const isPreliminary = part.state === "output-available" && part.preliminary === true;

  return {
    task: input?.task || "unknown task",
    modelId: input?.model,
    message: getSubagentMessage(part, liveState),
    pendingApprovalIds: liveState?.pendingApprovalIds ?? [],
    isRunning:
      (isChatBusy && (isPreliminary || liveState?.status === "running")) ||
      (liveState?.isBackground === true && liveState.status === "running"),
    isFinished: status.text === FINISHED_TEXT,
    status,
    statusText: status.text,
    startedAt: liveState?.startedAt,
    controls: isActive
      ? {
          kind: "subagent" as const,
          startedAt: liveState.startedAt,
          onStop: () => void stopSubAgent(callId),
          onMoveToBackground:
            liveState.isBackground || liveState.stopRequested
              ? undefined
              : () => moveSubAgentToBackground(callId),
        }
      : undefined,
    errorText,
    handleApproval,
  };
}
