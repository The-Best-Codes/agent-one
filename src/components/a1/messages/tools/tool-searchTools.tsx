import { IconCircleX, IconTool } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";
import { useState } from "react";

import { Spinner } from "@/components/ui/spinner";
import { getToolDisplayName } from "@/lib/ai/tools/mcp";
import { TOOL_CANCELLED_BY_USER_SYMBOL } from "@/lib/constants";

import { ToolErrorAccordion } from "./tool-error-accordion";

interface SearchToolsInput {
  query?: string;
}

interface SearchToolsOutput {
  tools?: { name: string }[];
}

export const MessagePartToolSearchTools = ({ part }: { part: ToolUIPart }) => {
  const callId = part.toolCallId;
  const [isErrorAccordionOpen, setIsErrorAccordionOpen] = useState<boolean | undefined>();
  const query = (part.input as SearchToolsInput | undefined)?.query;

  switch (part.state) {
    case "output-available": {
      const tools = (part.output as SearchToolsOutput | undefined)?.tools ?? [];
      return (
        <div key={callId} className="flex flex-col gap-1">
          <div className="flex items-center gap-1">
            <IconTool className="text-foreground size-4 shrink-0" />
            <span className="text-foreground text-sm font-bold">
              {tools.length === 0
                ? "No tools found"
                : tools.length === 1
                  ? "Found 1 tool"
                  : `Found ${tools.length} tools`}
              {query ? ` for "${query}"` : ""}
            </span>
          </div>
          {tools.length > 0 && (
            <span className="text-muted-foreground pl-5 text-xs">
              {tools.map((tool) => getToolDisplayName(tool.name)).join(", ")}
            </span>
          )}
        </div>
      );
    }

    case "output-error":
      if (part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL) {
        return (
          <div key={callId} className="flex items-center gap-1">
            <IconCircleX className="text-muted-foreground size-4 shrink-0" />
            <span className="text-muted-foreground text-sm font-bold">
              Searching for tools was cancelled
            </span>
          </div>
        );
      }
      return (
        <ToolErrorAccordion
          callId={callId}
          errorText={part.errorText}
          isOpen={isErrorAccordionOpen}
          onOpenChange={setIsErrorAccordionOpen}
          title="Couldn't search for tools"
        />
      );

    case "output-denied":
      return (
        <div key={callId} className="flex items-center gap-1">
          <IconCircleX className="text-muted-foreground size-4 shrink-0" />
          <span className="text-muted-foreground text-sm font-bold">
            Searching for tools was denied
          </span>
        </div>
      );

    default:
      return (
        <div key={callId} className="flex items-center gap-1">
          <Spinner />
          <span className="text-foreground text-sm font-bold">
            {query ? `Searching for tools: "${query}"...` : "Searching for tools..."}
          </span>
        </div>
      );
  }
};

MessagePartToolSearchTools.displayName = "MessagePartToolSearchTools";
