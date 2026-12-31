import { type MouseEvent, useLayoutEffect, useRef, useState } from "react";

import { ChatLink } from "@/components/chat/chat-link";
import { MentionChip } from "@/components/chat/mention-chip";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { useSidePanelChatId } from "@/contexts/side-panel/side-panel-hooks";
import { useFilePreview } from "@/hooks/use-file-preview";
import { getFileKind, getMediaType } from "@/lib/attachments";
import { parseChatMentionHref, parseLocalPath } from "@/lib/chat-mentions";
import { getFileIconSvg, getFileName } from "@/lib/file-icons";
import { type FilePreviewContent, openFilePreview } from "@/lib/file-preview";
import { formatBytes } from "@/lib/intl";
import { cn } from "@/lib/utils";

const IMAGE_CLASS = "not-prose max-h-96 max-w-full rounded-md";

const imageSizes = new Map<string, { width: number; aspectRatio: number }>();

function getFileDescription(path: string, content: FilePreviewContent | null) {
  if (!content) return "Loading…";
  if (content.status === "missing") return "File not found";
  if (content.status === "folder") return "Folder";
  const name = getFileName(path);
  const dot = name.lastIndexOf(".");
  const type = dot > 0 ? name.slice(dot + 1).toUpperCase() : "File";
  return `${type} · ${formatBytes(content.size)}`;
}

function LocalFile({ path, alt, title }: { path: string; alt?: string; title?: string }) {
  const chatId = useSidePanelChatId();
  const content = useFilePreview(path, { isInline: true });
  const imageRef = useRef<HTMLImageElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isBroken, setIsBroken] = useState(false);
  const size = imageSizes.get(path);
  const name = getFileName(path);
  const open = (event: MouseEvent) => {
    event.preventDefault();
    openFilePreview(path, chatId);
  };

  useLayoutEffect(() => {
    const image = imageRef.current;
    if (!isLoaded || !image?.offsetHeight) return;
    imageSizes.set(path, {
      width: image.offsetWidth,
      aspectRatio: image.offsetWidth / image.offsetHeight,
    });
  }, [isLoaded, path]);

  if (content?.status === "media" && !isBroken) {
    return (
      <button
        type="button"
        title={title || alt || name}
        onClick={open}
        className={cn(
          "focus-visible:ring-ring/50 block cursor-pointer rounded-md outline-none focus-visible:ring-[3px]",
          getMediaType(path) === "image/svg+xml" ? "w-full max-w-sm" : "max-w-full",
        )}
      >
        <img
          ref={imageRef}
          src={content.url}
          alt={alt || name}
          style={isLoaded ? undefined : size}
          onLoad={() => setIsLoaded(true)}
          onError={() => setIsBroken(true)}
          className={IMAGE_CLASS}
        />
      </button>
    );
  }

  if (!content && getFileKind(getMediaType(path)) === "image") {
    return <Skeleton className={size ? "max-w-full" : "h-48 w-full max-w-sm"} style={size} />;
  }

  return (
    <Item
      asChild
      variant="outline"
      size="xs"
      className="not-prose bg-background text-foreground hover:bg-muted max-w-sm flex-nowrap text-left"
    >
      <button type="button" title={path} onClick={open}>
        <ItemMedia variant="icon" dangerouslySetInnerHTML={{ __html: getFileIconSvg(path) }} />
        <ItemContent className="min-w-0">
          <ItemTitle className="max-w-full">
            <span className="truncate">{name}</span>
          </ItemTitle>
          <ItemDescription className="line-clamp-1">
            {getFileDescription(path, content)}
          </ItemDescription>
        </ItemContent>
      </button>
    </Item>
  );
}

export function MarkdownImage({
  src,
  alt,
  title,
}: {
  src: string | null;
  alt?: string;
  title?: string;
}) {
  if (!src) return alt;
  if (src.startsWith("streamdown:")) return null;

  const path = parseLocalPath(src);
  if (path) return <LocalFile key={path} path={path} alt={alt} title={title} />;

  const mention = parseChatMentionHref(src, alt);
  if (mention) return <MentionChip mention={mention} />;

  const kind = getFileKind(getMediaType(src.split(/[?#]/)[0]));
  if (kind !== "image" && kind !== "other")
    return (
      <ChatLink href={src} className="inline-link">
        {alt || src}
      </ChatLink>
    );
  return (
    <img src={src} alt={alt ?? ""} title={title} className={cn("inline-block", IMAGE_CLASS)} />
  );
}
