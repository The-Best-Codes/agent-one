import { IconAppWindow, IconCopy, IconExternalLink } from "@tabler/icons-react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { ComponentProps, MouseEvent } from "react";
import { toast } from "sonner";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useSidePanelChatId } from "@/contexts/side-panel/side-panel-hooks";
import { isWebUrl } from "@/lib/browser";
import { getLogger } from "@/lib/logger";
import { openSidePanelTab } from "@/lib/side-panel";

const logger = getLogger(import.meta.url);

function openInDefaultBrowser(href: string) {
  openUrl(href).catch((error: unknown) => {
    logger.error("Failed to open link:", error);
    toast.error("Couldn't open this link", { id: "chat-link-open-error" });
  });
}

export function ChatLink({ href, onClick, onAuxClick, children, ...props }: ComponentProps<"a">) {
  const chatId = useSidePanelChatId();

  if (!href) return <a {...props}>{children}</a>;

  const canOpenInPanel = !!chatId && isWebUrl(href);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    event.preventDefault();
    const wantsDefaultBrowser =
      event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey;
    if (canOpenInPanel && !wantsDefaultBrowser) openSidePanelTab(chatId, href);
    else openInDefaultBrowser(href);
  };

  const handleAuxClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onAuxClick?.(event);
    if (event.defaultPrevented || event.button !== 1) return;
    event.preventDefault();
    openInDefaultBrowser(href);
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild className="select-text">
        <a {...props} href={href} onClick={handleClick} onAuxClick={handleAuxClick}>
          {children}
        </a>
      </ContextMenuTrigger>
      <ContextMenuContent className="max-w-80">
        <ContextMenuGroup>
          {canOpenInPanel && (
            <ContextMenuItem onSelect={() => openSidePanelTab(chatId, href)}>
              <IconAppWindow />
              Open in side panel
            </ContextMenuItem>
          )}
          <ContextMenuItem onSelect={() => openInDefaultBrowser(href)}>
            <IconExternalLink />
            Open in your browser
          </ContextMenuItem>
        </ContextMenuGroup>
        <ContextMenuSeparator />
        <ContextMenuGroup>
          <ContextMenuItem
            onSelect={() => {
              writeText(href).catch((error: unknown) =>
                logger.error("Failed to copy link:", error),
              );
            }}
          >
            <IconCopy />
            Copy link
          </ContextMenuItem>
        </ContextMenuGroup>
      </ContextMenuContent>
    </ContextMenu>
  );
}
