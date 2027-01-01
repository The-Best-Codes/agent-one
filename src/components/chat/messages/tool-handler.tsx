import type { ToolUIPart, UIMessage } from "ai";
import { deepEqual } from "fast-equals";
import { memo } from "react";

import { hideAutomaticApprovalRequest } from "@/lib/ai/tools/approval";
import { getLogger } from "@/lib/logger";

import { AutoModeVerdict } from "./parts/auto-mode-verdict";
import { MessagePartFallback } from "./parts/fallback";
import { MessagePartToolAnalyzeFile } from "./tools/tool-analyzeFile";
import { MessagePartToolBackgroundTasks } from "./tools/tool-backgroundTasks";
import { MessagePartToolBrowser } from "./tools/tool-browser";
import { MessagePartToolCall } from "./tools/tool-call";
import { MessagePartToolComputerUseAct } from "./tools/tool-computerUseAct";
import { MessagePartToolComputerUseObserve } from "./tools/tool-computerUseObserve";
import { MessagePartToolCreateFile } from "./tools/tool-createFile";
import { MessagePartToolCreateScheduledAgent } from "./tools/tool-createScheduledAgent";
import { MessagePartToolDateTime } from "./tools/tool-dateTime";
import { MessagePartToolDeleteFile } from "./tools/tool-deleteFile";
import { MessagePartToolDeleteScheduledAgent } from "./tools/tool-deleteScheduledAgent";
import { MessagePartToolEditFile } from "./tools/tool-editFile";
import { ToolErrorBoundary } from "./tools/tool-error-boundary";
import { MessagePartToolExecuteCommand } from "./tools/tool-executeCommand";
import { MessagePartToolGetAccountDetails } from "./tools/tool-getAccountDetails";
import { MessagePartToolGetSetting } from "./tools/tool-getSetting";
import { MessagePartToolGetUrlContent } from "./tools/tool-getUrlContent";
import { MessagePartToolListScheduledAgents } from "./tools/tool-listScheduledAgents";
import { MessagePartToolListSettings } from "./tools/tool-listSettings";
import { MessagePartToolListSkills } from "./tools/tool-listSkills";
import { MessagePartToolMemory } from "./tools/tool-memory";
import { MessagePartToolReadChat } from "./tools/tool-readChat";
import { MessagePartToolReadSettings } from "./tools/tool-readSettings";
import { MessagePartToolSearchChats } from "./tools/tool-searchChats";
import { MessagePartToolSendFeedback } from "./tools/tool-sendFeedback";
import { MessagePartToolSubAgent } from "./tools/tool-subAgent";
import { MessagePartToolToolCatalog } from "./tools/tool-toolCatalog";
import { MessagePartToolUpdateScheduledAgent } from "./tools/tool-updateScheduledAgent";
import { MessagePartToolUpdateSetting } from "./tools/tool-updateSetting";
import { MessagePartToolViewFile } from "./tools/tool-viewFile";
import { MessagePartToolWebSearch } from "./tools/tool-webSearch";

const logger = getLogger(import.meta.url);

type MessageToolHandlerProps = {
  part: UIMessage["parts"][number];
};

function ToolPart({ part }: MessageToolHandlerProps) {
  switch (part.type) {
    case "tool-dateTime":
      return <MessagePartToolDateTime part={part} />;
    case "tool-getUrlContent":
      return <MessagePartToolGetUrlContent part={part} />;
    case "tool-webSearch":
      return <MessagePartToolWebSearch part={part} />;
    case "tool-memory":
      return <MessagePartToolMemory part={part} />;
    case "tool-editFile":
      return <MessagePartToolEditFile part={part} />;
    case "tool-createFile":
      return <MessagePartToolCreateFile part={part} />;
    case "tool-deleteFile":
      return <MessagePartToolDeleteFile part={part} />;
    case "tool-viewFile":
      return <MessagePartToolViewFile part={part} />;
    case "tool-analyzeFile":
      return <MessagePartToolAnalyzeFile part={part} />;
    case "tool-executeCommand":
      return <MessagePartToolExecuteCommand part={part} />;
    case "tool-subAgent":
      return <MessagePartToolSubAgent part={part} />;
    case "tool-readSettings":
      return <MessagePartToolReadSettings part={part} />;
    case "tool-listSettings":
      return <MessagePartToolListSettings part={part} />;
    case "tool-getSetting":
      return <MessagePartToolGetSetting part={part} />;
    case "tool-updateSetting":
      return <MessagePartToolUpdateSetting part={part} />;
    case "tool-listScheduledAgents":
      return <MessagePartToolListScheduledAgents part={part} />;
    case "tool-createScheduledAgent":
      return <MessagePartToolCreateScheduledAgent part={part} />;
    case "tool-updateScheduledAgent":
      return <MessagePartToolUpdateScheduledAgent part={part} />;
    case "tool-deleteScheduledAgent":
      return <MessagePartToolDeleteScheduledAgent part={part} />;
    case "tool-toolCatalog":
      return <MessagePartToolToolCatalog part={part} />;
    case "tool-searchChats":
      return <MessagePartToolSearchChats part={part} />;
    case "tool-readChat":
      return <MessagePartToolReadChat part={part} />;
    case "tool-sendFeedback":
      return <MessagePartToolSendFeedback part={part} />;
    case "tool-computerUseObserve":
      return <MessagePartToolComputerUseObserve part={part} />;
    case "tool-computerUseAct":
      return <MessagePartToolComputerUseAct part={part} />;
    case "tool-browserObserve":
    case "tool-browserAct":
      return <MessagePartToolBrowser part={part} />;
    case "tool-getAccountDetails":
      return <MessagePartToolGetAccountDetails part={part} />;
    case "tool-backgroundTasks":
      return <MessagePartToolBackgroundTasks part={part} />;
    case "tool-listSkills":
      return <MessagePartToolListSkills part={part} />;
    default:
      return <MessagePartToolCall part={part as ToolUIPart} />;
  }
}

export const MessageToolHandler = memo(
  ({ part }: MessageToolHandlerProps) => {
    if (!part.type.startsWith("tool-")) {
      logger.error(`MessagePartToolHandler received a non-tool part type: ${part.type}`);
      return <MessagePartFallback {...part} />;
    }

    if (part.type === "tool-describeNextTool") {
      return null;
    }

    const visiblePart = hideAutomaticApprovalRequest(part as ToolUIPart);

    return (
      <>
        <ToolErrorBoundary
          fallback={
            visiblePart.state === "output-error" ? (
              <ToolPart part={{ ...visiblePart, input: undefined }} />
            ) : (
              <MessagePartToolCall part={visiblePart} />
            )
          }
        >
          <ToolPart part={visiblePart} />
        </ToolErrorBoundary>
        <AutoModeVerdict part={part as ToolUIPart} />
      </>
    );
  },
  (prevProps, nextProps) => {
    return deepEqual(prevProps.part, nextProps.part);
  },
);

MessageToolHandler.displayName = "MessageToolHandler";
