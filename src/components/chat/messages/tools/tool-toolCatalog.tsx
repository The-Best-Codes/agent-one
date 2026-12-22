import { IconCircleX, IconTool } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";
import { useState } from "react";

import { Spinner } from "@/components/ui/spinner";
import { TOOL_CANCELLED_BY_USER_SYMBOL } from "@/lib/constants";
import { formatCount } from "@/lib/intl";

import { ToolErrorAccordion } from "./tool-error-accordion";

interface ToolCatalogInput {
  action?: "search" | "load";
}

interface ToolCatalogOutput {
  tools?: unknown[];
}

export const MessagePartToolToolCatalog = ({ part }: { part: ToolUIPart }) => {
  const callId = part.toolCallId;
  const [isErrorAccordionOpen, setIsErrorAccordionOpen] = useState<boolean | undefined>();
  const isLoad = (part.input as ToolCatalogInput | undefined)?.action === "load";

  switch (part.state) {
    case "input-streaming":
    case "input-available":
      return (
        <div key={callId} className="flex items-center gap-1">
          <Spinner />
          <span className="text-foreground text-sm font-bold">
            {isLoad ? "Loading tools..." : "Searching for tools..."}
          </span>
        </div>
      );

    case "output-available": {
      const count = (part.output as ToolCatalogOutput | undefined)?.tools?.length ?? 0;
      return (
        <div key={callId} className="flex items-center gap-1">
          <IconTool className="text-foreground size-4 shrink-0" />
          <span className="text-foreground text-sm font-bold">
            {isLoad ? "Loaded" : "Found"} {formatCount(count, { one: "tool", other: "tools" })}
          </span>
        </div>
      );
    }

    case "output-error":
      if (part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL) {
        return (
          <div key={callId} className="flex items-center gap-1">
            <IconCircleX className="text-muted-foreground size-4 shrink-0" />
            <span className="text-muted-foreground text-sm font-bold">
              {isLoad ? "Loading tools cancelled" : "Tool search cancelled"}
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
          title={isLoad ? "Couldn't load tools" : "Couldn't search for tools"}
        />
      );

    default:
      return (
        <div key={callId} className="flex items-center gap-1">
          <IconTool className="text-foreground size-4 shrink-0" />
          <span className="text-foreground text-sm font-bold">
            {isLoad ? "Loaded tools" : "Searched for tools"}
          </span>
        </div>
      );
  }
};

MessagePartToolToolCatalog.displayName = "MessagePartToolToolCatalog";
