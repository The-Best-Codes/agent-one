import { isToolUIPart, type ToolUIPart, type UIMessage } from "ai";
import { useCallback, useSyncExternalStore } from "react";

import { type ChatApprovalHandler, useChatStatus } from "@/contexts/chat/chat-hooks";
import {
  getSubAgentLiveState,
  respondToSubAgentApproval,
  subscribeSubAgentLiveState,
  type SubAgentInput,
  type SubAgentLiveState,
  type SubAgentOutput,
} from "@/lib/ai/tools/subAgent";
import { TOOL_CANCELLED_BY_USER_SYMBOL } from "@/lib/constants";
import { selectPlural } from "@/lib/intl";

function getStatusText(
  part: ToolUIPart,
  liveState: SubAgentLiveState | null,
  errorText: string | undefined,
) {
  if (part.state === "output-denied") return "Subagent denied";
  if (part.state === "output-error") {
    return part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL
      ? "Subagent cancelled"
      : "Subagent error";
  }
  if (liveState?.status === "waiting-approval") {
    return selectPlural(liveState.pendingApprovalIds.length, {
      one: "Subagent waiting for approval",
      other: "Subagent waiting for approvals",
    });
  }
  if (part.state === "approval-responded" && part.approval?.approved === false) {
    return "Subagent denied";
  }
  if (part.state === "output-available" && !part.preliminary) {
    return errorText ? "Subagent error" : "Subagent finished";
  }
  if (
    part.state === "output-available" ||
    part.state === "approval-responded" ||
    part.state === "input-available"
  ) {
    return "Subagent running";
  }
  return "Preparing subagent";
}

function getErrorText(part: ToolUIPart, output: SubAgentOutput | undefined) {
  if (part.state === "output-error") {
    return part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL ? undefined : part.errorText;
  }
  return output?.kind === "complete" ? output.error : undefined;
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
    ? finishMessage(message, getErrorText(part, output) ?? TOOL_CANCELLED_BY_USER_SYMBOL)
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
  const errorText = getErrorText(part, output);
  const isChatBusy = chatStatus === "streaming" || chatStatus === "submitted";
  const isPreliminary = part.state === "output-available" && part.preliminary === true;

  return {
    task: input?.task || "unknown task",
    modelId: input?.model,
    message: getSubagentMessage(part, liveState),
    pendingApprovalIds: liveState?.pendingApprovalIds ?? [],
    isRunning: isChatBusy && (isPreliminary || liveState?.status === "running"),
    statusText: getStatusText(part, liveState, errorText),
    errorText,
    handleApproval,
  };
}
