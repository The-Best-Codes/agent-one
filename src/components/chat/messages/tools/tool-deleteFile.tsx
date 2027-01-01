import { IconTrash } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { ToolFileUI } from "./tool-file-ui";
import { getToolInput } from "./tool-input";

export const MessagePartToolDeleteFile = ({ part }: { part: ToolUIPart }) => (
  <ToolFileUI
    part={part}
    icon={IconTrash}
    isDestructive
    path={getToolInput<{ filePath: string }>(part).filePath}
    verb="delete"
    running="Deleting"
    done="Deleted"
  />
);

MessagePartToolDeleteFile.displayName = "MessagePartToolDeleteFile";
