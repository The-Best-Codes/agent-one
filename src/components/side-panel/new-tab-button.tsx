import { IconMenu2, IconPlus, IconSettings, IconTerminal2, IconWorld } from "@tabler/icons-react";
import { useAtom } from "jotai";
import { useRef, useState } from "react";

import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BLANK_PAGE_URL } from "@/lib/browser";
import {
  getChatSidePanel,
  type NewTabAction,
  newTabActionAtom,
  openSidePanelTab,
  openTerminalTab,
} from "@/lib/side-panel";
import { focusTerminalSession } from "@/lib/terminal";

export function NewTabButton({ chatId }: { chatId: string }) {
  const [action, setAction] = useAtom(newTabActionAtom);
  const [isOpen, setIsOpen] = useState(false);
  // The menu holds focus until it closes, so a browser tab opened sooner can't focus its address bar
  const opensBrowserOnCloseRef = useRef(false);
  const openBrowser = () => openSidePanelTab(chatId, BLANK_PAGE_URL);
  const openTerminal = () => openTerminalTab(chatId);

  const handleOpenChange = (open: boolean) => {
    if (open && action === "browser") openBrowser();
    else if (open && action === "terminal") openTerminal();
    else setIsOpen(open);
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={handleOpenChange}>
      <AdaptiveTooltip>
        <AdaptiveTooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="New tab"
              data-agentone-browser-snapshot-trigger
              onContextMenu={(event) => {
                event.preventDefault();
                setIsOpen(true);
              }}
            >
              <IconPlus />
            </Button>
          </DropdownMenuTrigger>
        </AdaptiveTooltipTrigger>
        <AdaptiveTooltipContent side="left">New tab</AdaptiveTooltipContent>
      </AdaptiveTooltip>
      <DropdownMenuContent
        align="end"
        className="w-48"
        onCloseAutoFocus={(event) => {
          if (opensBrowserOnCloseRef.current) {
            opensBrowserOnCloseRef.current = false;
            event.preventDefault();
            openBrowser();
            return;
          }
          const { tabs, activeTabId } = getChatSidePanel(chatId);
          if (!activeTabId || !tabs.find((tab) => tab.id === activeTabId)?.isTerminal) return;
          event.preventDefault();
          focusTerminalSession(activeTabId);
        }}
      >
        <DropdownMenuGroup>
          <DropdownMenuItem
            onSelect={() => {
              opensBrowserOnCloseRef.current = true;
            }}
          >
            <IconWorld />
            New browser tab
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={openTerminal}>
            <IconTerminal2 />
            New terminal
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <IconSettings />
              Behavior
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup
                value={action}
                onValueChange={(value) => setAction(value as NewTabAction)}
              >
                <DropdownMenuLabel>Clicking "+" opens</DropdownMenuLabel>
                <DropdownMenuRadioItem value="browser">
                  <IconWorld />
                  Browser tab
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="terminal">
                  <IconTerminal2 />
                  Terminal
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="choose">
                  <IconMenu2 />
                  This menu
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
