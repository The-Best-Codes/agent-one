import { IconLayoutSidebarRightExpand } from "@tabler/icons-react";

import { ShortcutKbd } from "@/components/common/shortcut-kbd";
import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Button } from "@/components/ui/button";
import { useChatSidePanel } from "@/hooks/use-chat-side-panel";
import { setSidePanelOpen } from "@/lib/side-panel";

export function SidePanelToggle({ chatId }: { chatId: string }) {
  const { open } = useChatSidePanel(chatId);
  if (open) return null;

  return (
    <AdaptiveTooltip>
      <AdaptiveTooltipTrigger asChild>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Open side panel"
          className="dark:bg-background dark:hover:bg-muted size-6"
          onClick={() => setSidePanelOpen(chatId, true)}
        >
          <IconLayoutSidebarRightExpand />
        </Button>
      </AdaptiveTooltipTrigger>
      <AdaptiveTooltipContent side="left">
        Open side panel
        <ShortcutKbd id="toggleSidePanel" />
      </AdaptiveTooltipContent>
    </AdaptiveTooltip>
  );
}
