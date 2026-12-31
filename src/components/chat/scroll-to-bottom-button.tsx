"use client";
import { IconChevronDown } from "@tabler/icons-react";
import { useAtom } from "jotai";

import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { cn } from "@/lib/utils";

interface ScrollToBottomButtonProps {
  onClick: () => void;
  className?: string;
}

export function ScrollToBottomButton({ onClick, className }: ScrollToBottomButtonProps) {
  const [showSetting, setShowSetting] = useAtom(settingAtoms.SHOW_CHAT_TO_BOTTOM_BUTTON);

  if (!showSetting) return null;

  return (
    <div className="absolute inset-x-0 bottom-2 z-10 flex justify-center">
      <ContextMenu>
        <ContextMenuTrigger>
          <Button
            data-testid="scroll-to-bottom"
            size="xs"
            onClick={onClick}
            className={cn("dark:bg-background dark:hover:bg-muted", className)}
            variant="outline"
            aria-label="Scroll to bottom"
          >
            <IconChevronDown data-testid="scroll-to-bottom-icon" data-icon="inline-start" />
            Scroll to bottom
          </Button>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuGroup>
            <ContextMenuLabel>Options</ContextMenuLabel>
            <ContextMenuItem variant="destructive" onSelect={() => setShowSetting(false)}>
              Never show this button
            </ContextMenuItem>
          </ContextMenuGroup>
        </ContextMenuContent>
      </ContextMenu>
    </div>
  );
}
