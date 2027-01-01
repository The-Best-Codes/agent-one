import { IconEye } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { formatCount, formatNumber } from "@/lib/intl";

import { ToolCodeView } from "./tool-code-view";
import { ToolFileUI } from "./tool-file-ui";
import { getToolInput } from "./tool-input";
import { ToolMeta } from "./tool-ui";

interface ViewFileOutput {
  content?: string;
  totalLines?: number;
  totalChars?: number;
  truncated?: boolean;
  startLine?: number;
  endLine?: number;
}

function describeLines({ startLine, endLine, totalLines }: ViewFileOutput) {
  if (totalLines === undefined) return undefined;
  const isPartial =
    startLine != null &&
    endLine != null &&
    endLine >= startLine &&
    (startLine > 1 || endLine !== totalLines);
  return isPartial
    ? `(${startLine}-${endLine} of ${totalLines} lines)`
    : `(${formatCount(totalLines, { one: "line", other: "lines" })})`;
}

export const MessagePartToolViewFile = ({ part }: { part: ToolUIPart }) => {
  const { filePath } = getToolInput<{ filePath: string }>(part);
  const output = (part.output ?? {}) as ViewFileOutput;

  return (
    <ToolFileUI
      part={part}
      icon={IconEye}
      path={filePath}
      verb="view"
      running="Viewing"
      done="Viewed"
      note={describeLines(output)}
      result={
        output.content && (
          <>
            <ToolCodeView path={filePath ?? ""} content={output.content} />
            {output.truncated && (
              <ToolMeta
                items={[
                  output.totalChars === undefined
                    ? "Only part of the file was read"
                    : `Only part of the file was read (${formatNumber(output.totalChars)} characters in total)`,
                ]}
              />
            )}
          </>
        )
      }
    />
  );
};

MessagePartToolViewFile.displayName = "MessagePartToolViewFile";
