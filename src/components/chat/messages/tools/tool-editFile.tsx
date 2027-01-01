import { IconPencil } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { ToolCodeView } from "./tool-code-view";
import { ToolFileUI } from "./tool-file-ui";
import { getToolInput } from "./tool-input";

interface EditFileInput {
  filePath: string;
  oldContent: string;
  newContent: string;
}

export const MessagePartToolEditFile = ({ part }: { part: ToolUIPart }) => {
  const { filePath, oldContent = "", newContent = "" } = getToolInput<EditFileInput>(part);

  return (
    <ToolFileUI
      part={part}
      icon={IconPencil}
      path={filePath}
      verb="edit"
      running="Editing"
      done="Edited"
      details={
        filePath &&
        (oldContent || newContent) && (
          <ToolCodeView path={filePath} original={oldContent} content={newContent} />
        )
      }
    />
  );
};

MessagePartToolEditFile.displayName = "MessagePartToolEditFile";
