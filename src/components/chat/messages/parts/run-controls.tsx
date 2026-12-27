import { IconPlayerSkipForward, IconPlayerStop } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Button } from "@/components/ui/button";

const SHOW_CONTROLS_DELAY_MS = 1000;

export function RunControls({
  kind,
  startedAt,
  onStop,
  onMoveToBackground,
}: {
  kind: "command" | "subagent";
  startedAt: number;
  onStop: () => void;
  onMoveToBackground?: () => void;
}) {
  const [isLongRunning, setIsLongRunning] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setIsLongRunning(true),
      Math.max(0, SHOW_CONTROLS_DELAY_MS - (Date.now() - startedAt)),
    );
    return () => window.clearTimeout(timeout);
  }, [startedAt]);

  if (!isLongRunning) return null;

  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <AdaptiveTooltip>
        <AdaptiveTooltipTrigger asChild>
          <Button
            size="icon-xs"
            variant="destructive"
            className="size-5 shrink-0"
            aria-label={`Stop ${kind}`}
            onClick={onStop}
          >
            <IconPlayerStop />
          </Button>
        </AdaptiveTooltipTrigger>
        <AdaptiveTooltipContent side="top">Stop {kind}</AdaptiveTooltipContent>
      </AdaptiveTooltip>
      {onMoveToBackground && (
        <AdaptiveTooltip>
          <AdaptiveTooltipTrigger asChild>
            <Button
              size="icon-xs"
              variant="secondary"
              className="size-5 shrink-0"
              aria-label={`Run ${kind} in background`}
              onClick={onMoveToBackground}
            >
              <IconPlayerSkipForward />
            </Button>
          </AdaptiveTooltipTrigger>
          <AdaptiveTooltipContent side="top">
            Run in background (AgentOne continues without waiting)
          </AdaptiveTooltipContent>
        </AdaptiveTooltip>
      )}
    </div>
  );
}
