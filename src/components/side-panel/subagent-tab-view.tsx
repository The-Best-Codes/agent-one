import { IconHierarchy3 } from "@tabler/icons-react";
import type { ToolUIPart, UIMessage } from "ai";
import { ScrollArea as ScrollAreaPrimitive } from "radix-ui";

import { AutoScrollContainer } from "@/components/chat/auto-scroll-container";
import { ChatScrollbar } from "@/components/chat/chat-scrollbar";
import { RunControls } from "@/components/chat/messages/parts/run-controls";
import { SubagentModel } from "@/components/chat/messages/parts/subagent-model";
import { SubagentTranscript } from "@/components/chat/messages/parts/subagent-transcript";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { ChatApprovalHandlerContext } from "@/contexts/chat/chat-context";
import { useChatLoading, useChatMessages } from "@/contexts/chat/chat-hooks";
import { useSubagentRun } from "@/hooks/use-subagent-run";

import { SubagentTask } from "./subagent-task";

function findSubagentPart(messages: UIMessage[], callId: string) {
  return messages
    .flatMap((message) => message.parts)
    .filter(
      (part): part is ToolUIPart => part.type === "tool-subAgent" && part.toolCallId === callId,
    )
    .at(-1);
}

function SubagentTabContent({ part }: { part: ToolUIPart }) {
  const {
    task,
    modelId,
    message,
    isRunning,
    isFinished,
    statusText,
    errorText,
    controls,
    handleApproval,
  } = useSubagentRun(part);

  return (
    <ScrollAreaPrimitive.Root type="auto" className="min-h-0 flex-1" data-testid="subagent-tab">
      <AutoScrollContainer
        scrollableClassName="mx-auto flex w-full max-w-3xl flex-col gap-3 p-3"
        buttonScrollBehavior={isRunning ? "instant" : "smooth"}
      >
        <div className="flex flex-col gap-2">
          {!isFinished && (
            <div className="flex items-center gap-1 text-sm font-bold">
              {isRunning ? <Spinner /> : <IconHierarchy3 className="size-4 shrink-0" />}
              {statusText}
              {controls && (
                <div className="ml-auto">
                  <RunControls {...controls} />
                </div>
              )}
            </div>
          )}
          <SubagentTask task={task} />
          {modelId && <SubagentModel modelId={modelId} />}
        </div>
        {message && (
          <ChatApprovalHandlerContext.Provider value={handleApproval}>
            <SubagentTranscript message={message} isBusy={isRunning} />
          </ChatApprovalHandlerContext.Provider>
        )}
        {errorText && (
          <div className="text-destructive text-xs wrap-break-word whitespace-pre-wrap">
            {errorText}
          </div>
        )}
      </AutoScrollContainer>
      <ChatScrollbar />
    </ScrollAreaPrimitive.Root>
  );
}

export function SubagentTabView({ callId }: { callId: string }) {
  const messages = useChatMessages();
  const isChatLoading = useChatLoading();
  const part = findSubagentPart(messages, callId);

  if (part) return <SubagentTabContent part={part} />;

  if (isChatLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner size="2xl" />
      </div>
    );
  }

  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <IconHierarchy3 />
        </EmptyMedia>
        <EmptyTitle>Subagent not found</EmptyTitle>
        <EmptyDescription>
          The message that started this subagent is no longer in this chat.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
