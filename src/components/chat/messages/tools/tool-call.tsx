import { IconTool } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { getToolDisplayName } from "@/lib/ai/tools/mcp";

import { getToolInput } from "./tool-input";
import { ToolBlock, ToolUI } from "./tool-ui";

const formatValue = (value: unknown) =>
  typeof value === "string" ? value : JSON.stringify(value, null, 2);

export const MessagePartToolCall = ({ part }: { part: ToolUIPart }) => {
  const target = `unknown tool "${getToolDisplayName(part.type.replace("tool-", ""), part.title)}"`;
  const input = getToolInput(part);

  return (
    <ToolUI
      part={part}
      icon={IconTool}
      ask={`use ${target}`}
      running={`Using ${target}`}
      done={`Used ${target}`}
      details={Object.keys(input).length > 0 && <ToolBlock isCode>{formatValue(input)}</ToolBlock>}
      result={part.output !== undefined && <ToolBlock isCode>{formatValue(part.output)}</ToolBlock>}
    />
  );
};

MessagePartToolCall.displayName = "MessagePartToolCall";
