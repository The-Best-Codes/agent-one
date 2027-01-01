import { IconHierarchy3 } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { RunControls } from "@/components/chat/messages/parts/run-controls";
import { SubagentTranscript } from "@/components/chat/messages/parts/subagent-transcript";
import { ChatApprovalHandlerContext } from "@/contexts/chat/chat-context";
import { useSidePanelChatId } from "@/contexts/side-panel/side-panel-hooks";
import { useModelCatalog } from "@/hooks/ai/use-model-catalog";
import { useSubagentRun } from "@/hooks/use-subagent-run";
import type { SubAgentInput } from "@/lib/ai/tools/subAgent";
import { truncateText } from "@/lib/intl";
import { openSubagentTab } from "@/lib/side-panel";

import { getToolInput } from "./tool-input";
import { ToolSidePanelButton, ToolSidePanelIconButton } from "./tool-side-panel-button";
import { ToolBlock, ToolMeta, ToolUI } from "./tool-ui";

export const MessagePartToolSubAgent = ({ part }: { part: ToolUIPart }) => {
  const chatId = useSidePanelChatId();
  const input = getToolInput<SubAgentInput>(part);
  const { getModelById } = useModelCatalog();
  const {
    task,
    modelId,
    message,
    pendingApprovalIds,
    isRunning,
    statusText,
    controls,
    handleApproval,
  } = useSubagentRun(part);

  const shortTask = truncateText(task, 96);
  const describe = (status: string) => (input.task ? `${status}: ${shortTask}` : status);
  const openTab = () => {
    if (chatId) openSubagentTab(chatId, part.toolCallId, shortTask);
  };

  const hasStarted =
    part.state === "input-available" ||
    part.state === "output-available" ||
    (part.state === "approval-responded" && part.approval.approved);

  if (hasStarted) {
    const pendingApprovalParts =
      message?.parts.filter(
        (candidate) =>
          "approval" in candidate &&
          candidate.approval &&
          pendingApprovalIds.includes(candidate.approval.id),
      ) ?? [];

    return (
      <div className="flex w-full max-w-3xl flex-col gap-2">
        <div className="flex w-full items-center gap-1">
          <ToolSidePanelButton
            icon={IconHierarchy3}
            isRunning={isRunning}
            title="Open transcript in side panel"
            disabled={!chatId}
            onClick={openTab}
          >
            {describe(statusText)}
          </ToolSidePanelButton>
          {controls && <RunControls {...controls} />}
        </div>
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

  return (
    <div className="flex w-full items-start gap-1">
      <ToolUI
        part={part}
        icon={IconHierarchy3}
        ask={input.runInBackground ? "run a subagent in the background" : "run a subagent"}
        running={describe("Subagent")}
        done={describe("Subagent finished")}
        failed={describe("Subagent failed")}
        details={
          input.task && (
            <>
              <ToolBlock>{input.task}</ToolBlock>
              <ToolMeta items={[modelId && (getModelById(modelId)?.name ?? modelId)]} />
            </>
          )
        }
      />
      {chatId && message && part.state === "output-error" && (
        <ToolSidePanelIconButton title="Open transcript in side panel" onClick={openTab} />
      )}
    </div>
  );
};

MessagePartToolSubAgent.displayName = "MessagePartToolSubAgent";
