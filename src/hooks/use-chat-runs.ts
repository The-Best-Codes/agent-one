import type { ToolUIPart, UIMessage } from "ai";
import { useAtomValue } from "jotai";
import { useMemo } from "react";

import { useChatMessages, useChatStatus } from "@/contexts/chat/chat-hooks";
import {
  type BackgroundTask,
  type BackgroundTaskKind,
  backgroundTasksAtom,
} from "@/lib/ai/background-tasks";

export interface ChatRun {
  key: string;
  callId: string;
  kind: BackgroundTaskKind;
  title: string;
  description?: string;
  isRunning: boolean;
  part: ToolUIPart;
}

const RUN_KINDS: Record<string, BackgroundTaskKind> = {
  "tool-executeCommand": "command",
  "tool-subAgent": "subagent",
};

function getChatRun(
  part: UIMessage["parts"][number],
  task: BackgroundTask | undefined,
  isChatBusy: boolean,
): Omit<ChatRun, "key"> | undefined {
  const kind = RUN_KINDS[part.type];
  if (!kind) return undefined;

  const toolPart = part as ToolUIPart;
  const { toolCallId: callId, state, input, output } = toolPart;
  const isUnfinished =
    state === "input-available" ||
    (toolPart.state === "approval-responded" && toolPart.approval.approved) ||
    (toolPart.state === "output-available" && toolPart.preliminary === true);
  const isRunning = task ? !task.result : isUnfinished && isChatBusy;
  if (!isRunning && !output) return undefined;

  const {
    actionLabel,
    command,
    task: subagentTask,
  } = (input ?? {}) as Partial<Record<string, string>>;
  const label = typeof actionLabel === "string" ? actionLabel.trim() : "";
  const text = (kind === "command" ? command : subagentTask) ?? "";
  return {
    callId,
    kind,
    title: label || text,
    description: label ? text : undefined,
    isRunning,
    part: toolPart,
  };
}

export function useChatRuns(chatId: string): ChatRun[] {
  const messages = useChatMessages();
  const { status } = useChatStatus();
  const backgroundTasks = useAtomValue(backgroundTasksAtom);
  const isChatBusy = status === "streaming" || status === "submitted";

  return useMemo(() => {
    return messages.flatMap((message) =>
      message.parts.flatMap((part, index) => {
        const task = "toolCallId" in part ? backgroundTasks.get(part.toolCallId) : undefined;
        const run = getChatRun(part, task?.chatId === chatId ? task : undefined, isChatBusy);
        return run ? { ...run, key: `${message.id}:${index}` } : [];
      }),
    );
  }, [messages, backgroundTasks, isChatBusy, chatId]);
}
