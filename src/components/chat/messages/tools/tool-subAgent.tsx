import {
  IconCircleCheck,
  IconCircleX,
  IconHierarchy3,
  IconLayoutSidebarRightExpand,
  IconX,
} from "@tabler/icons-react";
import type { ToolUIPart } from "ai";
import { useState } from "react";

import { SubagentModel } from "@/components/chat/messages/parts/subagent-model";
import { SubagentTranscript } from "@/components/chat/messages/parts/subagent-transcript";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ChatApprovalHandlerContext } from "@/contexts/chat/chat-context";
import { useChatApprovalHandler } from "@/contexts/chat/chat-hooks";
import { useSidePanelChatId } from "@/contexts/side-panel/side-panel-hooks";
import { useSubagentRun } from "@/hooks/use-subagent-run";
import { TOOL_CANCELLED_BY_USER_SYMBOL } from "@/lib/constants";
import { truncateText } from "@/lib/intl";
import { openSubagentTab } from "@/lib/side-panel";
import { cn } from "@/lib/utils";

import { ToolErrorAccordion } from "./tool-error-accordion";

interface SubAgentToolPartProps {
  part: ToolUIPart;
}

const ICON_CLASS_NAME =
  "transition-[opacity,scale] duration-200 group-enabled/subagent:group-hover/subagent:scale-0 group-enabled/subagent:group-hover/subagent:opacity-0";

export const MessagePartToolSubAgent = ({ part }: SubAgentToolPartProps) => {
  const callId = part.toolCallId;
  const chatId = useSidePanelChatId();
  const approvalHandler = useChatApprovalHandler();
  const { task, modelId, message, pendingApprovalIds, isRunning, statusText, handleApproval } =
    useSubagentRun(part);
  const [isErrorAccordionOpen, setIsErrorAccordionOpen] = useState<boolean | undefined>();

  const truncatedTask = truncateText(task, 96, "...");
  const pendingApprovalParts =
    message?.parts.filter(
      (candidate) =>
        "approval" in candidate &&
        candidate.approval &&
        pendingApprovalIds.includes(candidate.approval.id),
    ) ?? [];

  switch (part.state) {
    case "approval-requested":
      return (
        <div className="border-border flex w-full max-w-2xl flex-col gap-2 rounded-md border p-2">
          <div className="flex items-center gap-1">
            <IconHierarchy3 className="text-foreground size-4 shrink-0" />
            <span className="text-foreground text-sm font-bold">
              AgentOne wants to spawn a subagent
            </span>
          </div>
          <div className="bg-secondary rounded-sm px-2 py-1 text-xs wrap-break-word">{task}</div>
          {modelId && <SubagentModel modelId={modelId} />}
          <div className="flex items-center justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => approvalHandler?.({ id: part.approval.id, approved: false })}
            >
              <IconX data-icon="inline-start" />
              Deny
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => approvalHandler?.({ id: part.approval.id, approved: true })}
            >
              <IconCircleCheck data-icon="inline-start" />
              Approve
            </Button>
          </div>
        </div>
      );

    case "output-denied":
      return (
        <div className="flex items-center gap-1">
          <IconCircleX className="text-muted-foreground size-4 shrink-0" />
          <span className="text-muted-foreground text-sm font-bold">Subagent denied</span>
        </div>
      );

    case "input-streaming":
      return (
        <div className="flex items-center gap-1">
          <Spinner />
          <span className="text-foreground text-sm font-bold">Preparing subagent...</span>
        </div>
      );

    case "approval-responded":
    case "input-available":
    case "output-available": {
      if (part.approval?.approved === false) {
        return (
          <div className="flex items-center gap-1">
            <IconCircleX className="text-muted-foreground size-4 shrink-0" />
            <span className="text-muted-foreground text-sm font-bold">Subagent denied</span>
          </div>
        );
      }
      return (
        <div className="flex w-full max-w-3xl flex-col gap-2">
          <button
            type="button"
            title="Open transcript in side panel"
            disabled={!chatId}
            onClick={() => chatId && openSubagentTab(chatId, callId, truncatedTask)}
            className="group/subagent text-foreground focus-visible:ring-ring/50 flex max-w-full cursor-pointer items-center gap-1 self-start rounded-md text-left text-sm font-bold outline-none focus-visible:ring-[3px] disabled:cursor-default"
          >
            <span className="relative size-4 shrink-0">
              {isRunning ? (
                <Spinner className={cn("absolute inset-0", ICON_CLASS_NAME)} />
              ) : (
                <IconHierarchy3 className={cn("absolute inset-0 size-4", ICON_CLASS_NAME)} />
              )}
              <IconLayoutSidebarRightExpand className="absolute inset-0 size-4 scale-0 opacity-0 transition-[opacity,scale] duration-200 group-enabled/subagent:group-hover/subagent:scale-100 group-enabled/subagent:group-hover/subagent:opacity-100" />
            </span>
            <span className="max-w-2xl min-w-0 truncate">
              {statusText}: <code className="text-xs">{truncatedTask}</code>
            </span>
          </button>
          {message && pendingApprovalParts.length > 0 && (
            <ChatApprovalHandlerContext.Provider value={handleApproval}>
              <SubagentTranscript
                message={{ ...message, parts: pendingApprovalParts }}
                isBusy={false}
              />
            </ChatApprovalHandlerContext.Provider>
          )}
        </div>
      );
    }

    case "output-error":
      return (
        <div className="flex w-full items-start gap-1">
          <div className="min-w-0">
            {part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL ? (
              <div className="flex items-center gap-1">
                <IconCircleX className="text-muted-foreground size-4 shrink-0" />
                <span className="text-muted-foreground text-sm font-bold">Subagent cancelled</span>
              </div>
            ) : (
              <ToolErrorAccordion
                callId={callId}
                errorText={part.errorText}
                isOpen={isErrorAccordionOpen}
                onOpenChange={setIsErrorAccordionOpen}
                title="Subagent error"
              />
            )}
          </div>
          {chatId && message && (
            <Button
              variant="ghost"
              size="icon-xs"
              className="-my-0.5"
              title="Open transcript in side panel"
              aria-label="Open transcript in side panel"
              onClick={() => openSubagentTab(chatId, callId, truncatedTask)}
            >
              <IconLayoutSidebarRightExpand />
            </Button>
          )}
        </div>
      );

    default:
      return (
        <div className="flex items-center gap-1">
          <IconHierarchy3 className="text-foreground size-4 shrink-0" />
          <span className="text-foreground text-sm font-bold">Subagent executed</span>
        </div>
      );
  }
};

MessagePartToolSubAgent.displayName = "MessagePartToolSubAgent";
