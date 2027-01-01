import { IconFilePlus } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { ToolCodeView } from "./tool-code-view";
import { ToolFileUI } from "./tool-file-ui";
import { getToolInput } from "./tool-input";

interface CreateFileInput {
  filePath: string;
  content: string;
  overwrite?: boolean;
}

interface CreateFileOutput {
  overwritten?: boolean;
}

export const MessagePartToolCreateFile = ({ part }: { part: ToolUIPart }) => {
  const { filePath, content, overwrite } = getToolInput<CreateFileInput>(part);
  const output = part.output as CreateFileOutput | undefined;

  return (
    <ToolFileUI
      part={part}
      icon={IconFilePlus}
      path={filePath}
      verb={overwrite ? "overwrite" : "create"}
      running={overwrite ? "Overwriting" : "Creating"}
      done={output?.overwritten ? "Overwrote" : "Created"}
      details={filePath && content && <ToolCodeView path={filePath} content={content} />}
    />
  );
};

MessagePartToolCreateFile.displayName = "MessagePartToolCreateFile";
