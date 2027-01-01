import { IconSettings } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { getToolInput } from "./tool-input";
import { describeSetting, formatSettingValue } from "./tool-setting";
import { ToolUI } from "./tool-ui";

export const MessagePartToolGetSetting = ({ part }: { part: ToolUIPart }) => {
  const { key } = getToolInput<{ key: string }>(part);
  const output = part.output as { value?: unknown } | undefined;
  const target = describeSetting(key);

  return (
    <ToolUI
      part={part}
      icon={IconSettings}
      ask={`read ${target}`}
      running={`Reading ${target}`}
      done={
        output?.value === undefined
          ? `Read ${target}`
          : `Read ${target}: ${formatSettingValue(key, output.value)}`
      }
    />
  );
};

MessagePartToolGetSetting.displayName = "MessagePartToolGetSetting";
