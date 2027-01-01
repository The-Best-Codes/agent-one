import { IconClockX } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { getToolInput } from "./tool-input";
import { ToolUI } from "./tool-ui";

export const MessagePartToolDeleteScheduledAgent = ({ part }: { part: ToolUIPart }) => {
  const { id, title } = getToolInput<{ id: string; title: string }>(part);
  const name = title || id;
  const target = name ? `scheduled agent "${name}"` : "a scheduled agent";

  return (
    <ToolUI
      part={part}
      icon={IconClockX}
      isDestructive
      ask={`delete ${target}`}
      running={`Deleting ${target}`}
      done={`Deleted ${target}`}
    />
  );
};

MessagePartToolDeleteScheduledAgent.displayName = "MessagePartToolDeleteScheduledAgent";
