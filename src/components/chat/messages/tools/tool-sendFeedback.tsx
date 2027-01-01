import { IconBug } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { getLongTitleText, getToolInput } from "./tool-input";
import { ToolBlock, ToolMeta, ToolUI } from "./tool-ui";

interface SendFeedbackInput {
  summary: string;
  details: string;
  toolName: string;
  errorMessage: string;
}

export const MessagePartToolSendFeedback = ({ part }: { part: ToolUIPart }) => {
  const { summary, details, toolName, errorMessage } = getToolInput<SendFeedbackInput>(part);
  const problem = summary ? `: ${summary}` : "";

  const longSummary = getLongTitleText(part, summary);

  return (
    <ToolUI
      part={part}
      icon={IconBug}
      ask={`report a problem to the developers${problem}`}
      running={`Reporting a problem${problem}`}
      done={`Reported a problem${problem}`}
      failed={`Couldn't report a problem${problem}`}
      approveLabel="Send"
      denyLabel="Don't send"
      details={
        (longSummary || details || toolName || errorMessage) && (
          <>
            {longSummary && <ToolBlock>{longSummary}</ToolBlock>}
            {details && <ToolBlock>{details}</ToolBlock>}
            <ToolMeta items={[toolName && `While using ${toolName}`]} />
            {errorMessage && <ToolBlock isCode>{errorMessage}</ToolBlock>}
          </>
        )
      }
    />
  );
};

MessagePartToolSendFeedback.displayName = "MessagePartToolSendFeedback";
