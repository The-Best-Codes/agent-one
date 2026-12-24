import { IconPlayerSkipForward, IconPlayerStop } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Button } from "@/components/ui/button";
// TODO: Remove this? main.tsx sets up the global provider already
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  type ExecuteCommandLiveState,
  skipExecuteCommand,
  stopExecuteCommand,
} from "@/lib/ai/tools/executeCommand";

const SHOW_CONTROLS_DELAY_MS = 1000;

export function CommandControls({ liveState }: { liveState: ExecuteCommandLiveState | undefined }) {
  const [isLongRunning, setIsLongRunning] = useState(false);
  const startedAt = liveState?.startedAt;

  useEffect(() => {
    if (startedAt === undefined) return;
    const timeout = window.setTimeout(
      () => setIsLongRunning(true),
      Math.max(0, SHOW_CONTROLS_DELAY_MS - (Date.now() - startedAt)),
    );
    return () => window.clearTimeout(timeout);
  }, [startedAt]);

  if (!liveState || liveState.status === "completed" || !isLongRunning) return null;

  return (
    <TooltipProvider>
      <div className="flex shrink-0 items-center gap-0.5">
        <AdaptiveTooltip>
          <AdaptiveTooltipTrigger asChild>
            <Button
              size="icon-xs"
              variant="destructive"
              className="size-5 shrink-0"
              aria-label="Stop command"
              onClick={() => stopExecuteCommand(liveState.toolCallId)}
            >
              <IconPlayerStop />
            </Button>
          </AdaptiveTooltipTrigger>
          <AdaptiveTooltipContent side="top">Stop command</AdaptiveTooltipContent>
        </AdaptiveTooltip>
        {liveState.status === "running" && (
          <AdaptiveTooltip>
            <AdaptiveTooltipTrigger asChild>
              <Button
                size="icon-xs"
                variant="secondary"
                className="size-5 shrink-0"
                aria-label="Skip command"
                onClick={() => skipExecuteCommand(liveState.toolCallId)}
              >
                <IconPlayerSkipForward />
              </Button>
            </AdaptiveTooltipTrigger>
            <AdaptiveTooltipContent side="top">
              Skip command (leave it running in the background)
            </AdaptiveTooltipContent>
          </AdaptiveTooltip>
        )}
      </div>
    </TooltipProvider>
  );
}
