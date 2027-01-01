import { IconSettings } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { ToolUI } from "./tool-ui";

export const MessagePartToolListSettings = ({ part }: { part: ToolUIPart }) => (
  <ToolUI
    part={part}
    icon={IconSettings}
    ask="look at your settings"
    running="Looking at your settings"
    done="Looked at your settings"
  />
);

MessagePartToolListSettings.displayName = "MessagePartToolListSettings";
