import { IconCircleCheck, IconCircleX, IconTerminal2, IconX } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";
import { useState } from "react";

import { CommandControls } from "@/components/chat/messages/parts/command-controls";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useChatApprovalHandler } from "@/contexts/chat/chat-hooks";
import { useSidePanelChatId } from "@/contexts/side-panel/side-panel-hooks";
import { useCommandRun } from "@/hooks/use-command-run";
import { TOOL_CANCELLED_BY_USER_SYMBOL } from "@/lib/constants";
import { truncateText } from "@/lib/intl";
import { openCommandTab } from "@/lib/side-panel";

import { ToolErrorAccordion } from "./tool-error-accordion";
import { ToolSidePanelButton, ToolSidePanelIconButton } from "./tool-side-panel-button";

interface ExecuteCommandToolPartProps {
  part: ToolUIPart;
}

export const MessagePartToolExecuteCommand = ({ part }: ExecuteCommandToolPartProps) => {
  const callId = part.toolCallId;
  const chatId = useSidePanelChatId();
  const approvalHandler = useChatApprovalHandler();
  const { command, actionLabel, output, liveState, isBackgrounded, isRunning, statusText } =
    useCommandRun(part);
  const [isErrorAccordionOpen, setIsErrorAccordionOpen] = useState<boolean | undefined>();

  const truncatedCommand = truncateText(command, 80);
  const hasOutput = Boolean(output.stdout || output.stderr);
  const openTab = () => {
    if (chatId) openCommandTab(chatId, callId, actionLabel ?? truncatedCommand);
  };

  switch (part.state) {
    case "approval-requested":
      return (
        <div
          key={callId}
          className="border-border flex w-full max-w-2xl flex-col gap-2 rounded-md border p-2"
        >
          <div className="flex items-center gap-1">
            <IconTerminal2 className="text-foreground size-4 shrink-0" />
            <span className="text-foreground text-sm font-bold">
              AgentOne wants to run a command
            </span>
          </div>
          {actionLabel && <span className="text-foreground text-sm">{actionLabel}</span>}
          <code className="bg-secondary text-foreground rounded-sm px-2 py-1 text-xs break-all">
            {command}
          </code>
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
        <div key={callId} className="flex items-center gap-1">
          <IconCircleX className="text-muted-foreground size-4 shrink-0" />
          <span className="text-muted-foreground text-sm font-bold">Command denied</span>
        </div>
      );

    case "input-streaming":
      return (
        <div key={callId} className="flex items-center gap-1">
          <Spinner />
          <span className="text-foreground text-sm font-bold">Preparing command...</span>
        </div>
      );

    case "approval-responded":
    case "input-available":
    case "output-available": {
      if (part.approval?.approved === false) {
        return (
          <div key={callId} className="flex items-center gap-1">
            <IconCircleX className="text-muted-foreground size-4 shrink-0" />
            <span className="text-muted-foreground text-sm font-bold">Command denied</span>
          </div>
        );
      }
      const showStatus = statusText !== "Running" && statusText !== "Finished";
      return (
        <div key={callId} className="flex w-full max-w-3xl items-center gap-1">
          <ToolSidePanelButton
            icon={IconTerminal2}
            isRunning={isRunning}
            title={command}
            disabled={!chatId}
            onClick={openTab}
          >
            {actionLabel ?? (
              <>
                {isBackgrounded ? "Skipped" : isRunning ? "Running" : "Ran"}{" "}
                <code className="text-xs">{truncatedCommand}</code>
              </>
            )}
            {showStatus && ` (${statusText.toLowerCase()})`}
          </ToolSidePanelButton>
          <CommandControls liveState={liveState} />
        </div>
      );
    }

    case "output-error":
      if (part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL) {
        if (hasOutput) {
          return (
            <ToolSidePanelButton
              key={callId}
              icon={IconCircleX}
              title={command}
              disabled={!chatId}
              className="text-muted-foreground"
              onClick={openTab}
            >
              {actionLabel ? (
                `${actionLabel} (cancelled)`
              ) : (
                <>
                  Cancelled <code className="text-xs">{truncatedCommand}</code>
                </>
              )}
            </ToolSidePanelButton>
          );
        }

        return (
          <div key={callId} className="flex items-center gap-1">
            <IconCircleX className="text-muted-foreground size-4 shrink-0" />
            <span className="text-muted-foreground text-sm font-bold">Command cancelled</span>
          </div>
        );
      }
      return (
        <div key={callId} className="flex w-full items-start gap-1">
          <div className="min-w-0">
            <ToolErrorAccordion
              callId={callId}
              errorText={part.errorText}
              isOpen={isErrorAccordionOpen}
              onOpenChange={setIsErrorAccordionOpen}
              title="Error running command"
            />
          </div>
          {chatId && hasOutput && (
            <ToolSidePanelIconButton title="Open output in side panel" onClick={openTab} />
          )}
        </div>
      );

    default:
      return (
        <div key={callId} className="flex items-center gap-1">
          <IconTerminal2 className="text-foreground size-4 shrink-0" />
          <span className="text-foreground text-sm font-bold">Command executed</span>
        </div>
      );
  }
};

MessagePartToolExecuteCommand.displayName = "MessagePartToolExecuteCommand";
