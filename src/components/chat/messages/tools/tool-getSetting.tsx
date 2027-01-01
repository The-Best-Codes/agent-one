import { IconSettings } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { getToolInput } from "./tool-input";
import { ToolUI } from "./tool-ui";

export const MessagePartToolGetSetting = ({ part }: { part: ToolUIPart }) => {
  const { key } = getToolInput<{ key: string }>(part);
  const output = part.output as { value?: unknown } | undefined;
  const target = key ? `the "${key}" setting` : "a setting";

  return (
    <ToolUI
      part={part}
      icon={IconSettings}
      ask={`read ${target}`}
      running={`Reading ${target}`}
      done={
        output?.value === undefined
          ? `Read ${target}`
          : `Read ${target}: ${JSON.stringify(output.value)}`
      }
    />
  );
};

MessagePartToolGetSetting.displayName = "MessagePartToolGetSetting";
