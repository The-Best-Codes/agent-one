import { IconPhotoSearch } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { MentionChip } from "@/components/chat/mention-chip";
import { getFileName } from "@/lib/file-icons";

import { getToolInput } from "./tool-input";
import { ToolBlock, ToolUI } from "./tool-ui";

interface AnalyzeFileOutput {
  name?: string;
  description?: string;
}

export const MessagePartToolAnalyzeFile = ({ part }: { part: ToolUIPart }) => {
  const input = getToolInput<{ path: string; prompt: string }>(part);
  const output = part.output as AnalyzeFileOutput | undefined;
  const path = input.path?.trim();
  const name = output?.name ?? (path ? getFileName(path) : "a file");

  return (
    <ToolUI
      part={part}
      icon={IconPhotoSearch}
      ask={`analyze ${name}`}
      running={`Analyzing ${name}`}
      done={`Analyzed ${name}`}
      details={
        path && (
          <>
            <div>
              <MentionChip mention={{ kind: "file", value: path }} />
            </div>
            {input.prompt && (
              <p className="text-muted-foreground text-xs whitespace-pre-wrap">{input.prompt}</p>
            )}
          </>
        )
      }
      result={<ToolBlock>{output?.description || "No description was returned."}</ToolBlock>}
    />
  );
};

MessagePartToolAnalyzeFile.displayName = "MessagePartToolAnalyzeFile";
