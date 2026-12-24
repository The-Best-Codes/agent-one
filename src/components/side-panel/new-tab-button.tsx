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
  type NewTabAction,
  newTabActionAtom,
  openSidePanelTab,
  openTerminalTab,
} from "@/lib/side-panel";

export function NewTabButton({ chatId }: { chatId: string }) {
  const [action, setAction] = useAtom(newTabActionAtom);
  const [isOpen, setIsOpen] = useState(false);
  const openAfterMenuClosesRef = useRef<(() => void) | null>(null);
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
          const openTab = openAfterMenuClosesRef.current;
          if (!openTab) return;
          openAfterMenuClosesRef.current = null;
          event.preventDefault();
          openTab();
        }}
      >
        <DropdownMenuGroup>
          <DropdownMenuItem
            onSelect={() => {
              openAfterMenuClosesRef.current = openBrowser;
            }}
          >
            <IconWorld />
            New browser tab
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              openAfterMenuClosesRef.current = openTerminal;
            }}
          >
            <IconTerminal2 />
            New terminal
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <IconSettings />
              Clicking "+" opens
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup
                value={action}
                onValueChange={(value) => setAction(value as NewTabAction)}
              >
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
