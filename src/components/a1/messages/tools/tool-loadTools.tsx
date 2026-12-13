import { IconCircleX, IconTool } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";
import { useState } from "react";

import { Spinner } from "@/components/ui/spinner";
import { TOOL_CANCELLED_BY_USER_SYMBOL } from "@/lib/constants";

import { ToolErrorAccordion } from "./tool-error-accordion";

interface LoadToolsOutput {
  tools?: unknown[];
}

export const MessagePartToolLoadTools = ({ part }: { part: ToolUIPart }) => {
  const callId = part.toolCallId;
  const [isErrorAccordionOpen, setIsErrorAccordionOpen] = useState<boolean | undefined>();

  switch (part.state) {
    case "input-streaming":
    case "input-available":
      return (
        <div key={callId} className="flex items-center gap-1">
          <Spinner />
          <span className="text-foreground text-sm font-bold">Loading tools...</span>
        </div>
      );

    case "output-available": {
      const count = (part.output as LoadToolsOutput | undefined)?.tools?.length ?? 0;
      return (
        <div key={callId} className="flex items-center gap-1">
          <IconTool className="text-foreground size-4 shrink-0" />
          <span className="text-foreground text-sm font-bold">
            {count === 1 ? "Loaded 1 tool" : `Loaded ${count} tools`}
          </span>
        </div>
      );
    }

    case "output-error":
      if (part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL) {
        return (
          <div key={callId} className="flex items-center gap-1">
            <IconCircleX className="text-muted-foreground size-4 shrink-0" />
            <span className="text-muted-foreground text-sm font-bold">Loading tools cancelled</span>
          </div>
        );
      }
      return (
        <ToolErrorAccordion
          callId={callId}
          errorText={part.errorText}
          isOpen={isErrorAccordionOpen}
          onOpenChange={setIsErrorAccordionOpen}
          title="Couldn't load tools"
        />
      );

    default:
      return (
        <div key={callId} className="flex items-center gap-1">
          <IconTool className="text-foreground size-4 shrink-0" />
          <span className="text-foreground text-sm font-bold">Loaded tools</span>
        </div>
      );
  }
};

MessagePartToolLoadTools.displayName = "MessagePartToolLoadTools";
