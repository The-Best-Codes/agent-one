import type { ToolUIPart } from "ai";

import { MessagePartToolGetSetting } from "./tool-getSetting";
import { MessagePartToolListSettings } from "./tool-listSettings";

export const MessagePartToolReadSettings = ({ part }: { part: ToolUIPart }) =>
  (part.input as { key?: string } | undefined)?.key ? (
    <MessagePartToolGetSetting part={part} />
  ) : (
    <MessagePartToolListSettings part={part} />
  );

MessagePartToolReadSettings.displayName = "MessagePartToolReadSettings";
