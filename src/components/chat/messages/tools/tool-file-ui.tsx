import { getFileName } from "@/lib/file-icons";
import { cn } from "@/lib/utils";

import { ToolBlock, ToolUI, type ToolUIProps } from "./tool-ui";

function ToolPathLabel({ verb, path, note }: { verb: string; path?: string; note?: string }) {
  if (!path) return `${verb} a file`;
  const nameStart = Math.max(0, path.lastIndexOf(getFileName(path)) - 1);
  const folder = path.slice(0, nameStart);

  return (
    <span className="flex min-w-0 overflow-hidden whitespace-pre" title={path}>
      <span className="shrink-0">{`${verb} `}</span>
      <span className={cn("shrink-9999999 truncate", folder.length > 4 ? "min-w-6" : "min-w-fit")}>
        {folder}
      </span>
      <span className="min-w-0 truncate">{path.slice(nameStart)}</span>
      {note && <span className="shrink-0">{` ${note}`}</span>}
    </span>
  );
}

export function ToolFileUI({
  path,
  verb,
  running,
  done,
  note,
  details,
  ...props
}: Pick<ToolUIProps, "part" | "icon" | "details" | "result" | "isDestructive"> & {
  path?: string;
  verb: string;
  running: string;
  done: string;
  note?: string;
}) {
  return (
    <ToolUI
      {...props}
      ask={`${verb} a file`}
      running={<ToolPathLabel verb={running} path={path} />}
      done={<ToolPathLabel verb={done} path={path} note={note} />}
      failed={<ToolPathLabel verb={`Couldn't ${verb}`} path={path} />}
      details={
        path && (
          <>
            <ToolBlock isCode>{path}</ToolBlock>
            {details}
          </>
        )
      }
    />
  );
}
