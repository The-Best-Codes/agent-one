import { IconCalendar } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { ToolUI } from "./tool-ui";

export const MessagePartToolDateTime = ({ part }: { part: ToolUIPart }) => {
  const formatted = (part.output as { formatted?: string } | undefined)?.formatted;

  return (
    <ToolUI
      part={part}
      icon={IconCalendar}
      ask="check the date and time"
      running="Checking the date and time"
      done={`Checked the date and time${formatted ? `: ${formatted}` : ""}`}
    />
  );
};

MessagePartToolDateTime.displayName = "MessagePartToolDateTime";
