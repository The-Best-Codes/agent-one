import { IconTool } from "@tabler/icons-react";
import type { DynamicToolUIPart } from "ai";
import { useAtomValue } from "jotai";
import { useContext } from "react";

import { PerformantMarkdown } from "@/components/markdown/performant-markdown";
import { hideAutomaticApprovalRequest } from "@/lib/ai/tools/approval";
import { getToolDisplayName } from "@/lib/ai/tools/mcp";
import {
  getActionLabels,
  splitActionLabel,
  type ToolDisplayLabels,
} from "@/lib/ai/tools/mcp/action-label";
import { formatNumber } from "@/lib/intl";
import { settingAtoms } from "@/lib/jotai/settings-atoms";

import { ToolTitleOnlyContext } from "../tools/tool-title-context";
import { ToolBlock, ToolMeta, ToolUI } from "../tools/tool-ui";
import { AutoModeVerdict } from "./auto-mode-verdict";
import { MessagePartMcpApp } from "./mcp-app";

interface DynamicToolOutput {
  isError?: boolean;
  content?: { type?: string; text?: string }[];
}

interface DynamicToolPartProps {
  part: DynamicToolUIPart;
}

interface DynamicToolFallbackProps extends DynamicToolPartProps {
  labels: ToolDisplayLabels | null;
}

export const MessagePartDynamicTool = ({ part }: DynamicToolPartProps) => {
  const isTitleOnly = useContext(ToolTitleOnlyContext);
  const { input } = splitActionLabel(part.input);
  const toolLabels = getActionLabels(part.input);
  const visiblePart = hideAutomaticApprovalRequest(
    input === part.input ? part : { ...part, input },
  );
  const fallback = <MessagePartDynamicToolFallback part={visiblePart} labels={toolLabels} />;

  if (isTitleOnly) return fallback;

  return (
    <>
      <MessagePartMcpApp part={visiblePart} fallback={fallback} />
      <AutoModeVerdict part={part} />
    </>
  );
};

const hasInput = (input: unknown) =>
  input != null && (typeof input !== "object" || Object.keys(input).length > 0);

const formatOutput = (output: DynamicToolOutput | undefined) => {
  if (!output) return "No output";
  const { content } = output;
  return Array.isArray(content) &&
    content.length > 0 &&
    content.every((item) => typeof item?.text === "string")
    ? content.map((item) => item.text).join("\n")
    : (JSON.stringify(content ?? output, null, 2) ?? "No output");
};

const MessagePartDynamicToolFallback = ({ part, labels }: DynamicToolFallbackProps) => {
  const maxResultLength = useAtomValue(settingAtoms.MAX_TOOL_RESULT_CHARS);
  const name = `"${getToolDisplayName(part.toolName, part.title)}"`;
  const output = part.output as DynamicToolOutput | undefined;
  const outputText = part.state === "output-available" ? formatOutput(output) : "";
  const isLongOutput = outputText.length > maxResultLength;

  const result = isLongOutput ? (
    <>
      <ToolMeta items={[`The result is over ${formatNumber(maxResultLength)} characters`]} />
      <PerformantMarkdown maxHeight="200px" content={outputText} />
    </>
  ) : (
    <ToolBlock>{outputText}</ToolBlock>
  );

  return (
    <ToolUI
      part={part}
      icon={IconTool}
      ask={`use ${name}`}
      running={labels?.loadingTitle ?? `Using ${name}`}
      done={labels?.completedTitle ?? `Used ${name}`}
      failed={labels?.errorTitle ? `${labels.errorTitle} (failed)` : `Couldn't use ${name}`}
      error={output?.isError ? (isLongOutput ? result : outputText || "Unknown error") : undefined}
      details={
        (labels || hasInput(part.input)) && (
          <>
            <ToolMeta
              items={[labels && (part.state === "approval-requested" ? labels.loadingTitle : name)]}
            />
            {hasInput(part.input) && (
              <ToolBlock isCode>{JSON.stringify(part.input, null, 2)}</ToolBlock>
            )}
          </>
        )
      }
      result={result}
    />
  );
};

MessagePartDynamicTool.displayName = "MessagePartDynamicTool";
