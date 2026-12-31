import {
  IconCopy,
  IconDots,
  IconExternalLink,
  IconFile,
  IconFileOff,
  IconFolder,
  IconLink,
} from "@tabler/icons-react";
import { invoke } from "@tauri-apps/api/core";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { openPath, revealItemInDir } from "@tauri-apps/plugin-opener";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { useFilePreview } from "@/hooks/use-file-preview";
import { getFileName } from "@/lib/file-icons";
import type { FilePreviewContent } from "@/lib/file-preview";
import { formatBytes } from "@/lib/intl";
import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

function runFileAction(action: Promise<unknown>, errorMessage: string) {
  action.catch((error: unknown) => {
    logger.error(`${errorMessage}:`, error);
    toast.error(errorMessage, { id: "file-preview-error" });
  });
}

function PreviewBody({ content, name }: { content: FilePreviewContent; name: string }) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);

  if (content.status === "text") {
    return (
      <pre className="size-full overflow-auto p-3 font-mono text-xs wrap-anywhere whitespace-pre-wrap">
        {content.text}
      </pre>
    );
  }
  if (content.status === "media" && content.url !== brokenUrl) {
    switch (content.kind) {
      case "image":
        return (
          <img
            src={content.url}
            alt={name}
            onError={() => setBrokenUrl(content.url)}
            className="size-full object-contain p-3"
          />
        );
      case "video":
        return <video src={content.url} controls className="size-full" />;
      case "audio":
        return <audio src={content.url} controls className="w-full p-3" />;
      case "pdf":
        return <iframe src={content.url} title={name} className="size-full" />;
    }
  }
  if (content.status === "folder") {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconFolder />
          </EmptyMedia>
          <EmptyTitle>This is a folder</EmptyTitle>
          <EmptyDescription>Open it in your file manager to see what's inside.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  const missing = content.status === "missing";
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">{missing ? <IconFileOff /> : <IconFile />}</EmptyMedia>
        <EmptyTitle>{missing ? "File not found" : "No preview available"}</EmptyTitle>
        <EmptyDescription>
          {missing
            ? "This file was moved or deleted, so it can't be shown."
            : "AgentOne can't show this file. Open it in another app to see it."}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

export function FilePreview({
  path,
  isVisible = true,
  closeButton,
}: {
  path: string;
  isVisible?: boolean;
  closeButton?: ReactNode;
}) {
  const content = useFilePreview(path, { isVisible });
  const name = getFileName(path);
  const isMissing = content?.status === "missing";

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col" data-testid="file-preview">
      <div className="flex shrink-0 items-center gap-1 border-b p-2 pl-3">
        <div className="mr-1 flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium" title={name}>
            {name}
          </span>
          <span className="text-muted-foreground truncate text-xs" title={path}>
            {content && "size" in content ? `${formatBytes(content.size)} · ${path}` : path}
          </span>
        </div>
        <ButtonGroup>
          <Button
            variant="outline"
            size="sm"
            disabled={isMissing}
            onClick={() => runFileAction(openPath(path), "Couldn't open this file")}
          >
            <IconExternalLink data-icon="inline-start" />
            Open
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="File options"
                title="File options"
              >
                <IconDots />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuGroup>
                <DropdownMenuItem
                  disabled={isMissing}
                  onSelect={() =>
                    runFileAction(revealItemInDir(path), "Couldn't show this file in its folder")
                  }
                >
                  <IconFolder />
                  Show in folder
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={isMissing}
                  onSelect={() =>
                    runFileAction(
                      invoke("copy_file_to_clipboard", { path }),
                      "Couldn't copy this file",
                    )
                  }
                >
                  <IconCopy />
                  Copy file
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => runFileAction(writeText(path), "Couldn't copy the file path")}
                >
                  <IconLink />
                  Copy path
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
        {closeButton}
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        {content && <PreviewBody content={content} name={name} />}
      </div>
    </div>
  );
}
