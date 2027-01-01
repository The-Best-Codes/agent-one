import { IconMicrophone } from "@tabler/icons-react";
import { useSetAtom } from "jotai";

import { ShortcutKbd } from "@/components/common/shortcut-kbd";
import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Spinner } from "@/components/ui/spinner";
import type { useDictation } from "@/hooks/use-dictation";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { cn } from "@/lib/utils";

type Dictation = ReturnType<typeof useDictation>;

const LEVEL_BAR_HEIGHTS = [0.5, 1, 0.7, 0.4];

function getStatusText({ status, downloadPercent }: Dictation) {
  if (status !== "recording" && status !== "transcribing") return "";
  if (downloadPercent !== null) return `Downloading speech model… ${downloadPercent}%`;
  return status === "recording" ? "Listening…" : "Finishing…";
}

export function DictationButton({
  dictation,
  disabled,
}: {
  dictation: Dictation;
  disabled: boolean;
}) {
  const { status, isActive, downloadPercent, setLevelElement, toggle } = dictation;
  const setIsEnabled = useSetAtom(settingAtoms.DICTATION_ENABLED);
  const isRecording = status === "recording";
  const isBusy = isActive && !isRecording;
  const label = isRecording ? "Finish dictating" : "Dictate a message";

  return (
    <>
      <span
        role="status"
        className={cn(
          "text-muted-foreground min-w-0 truncate text-xs",
          downloadPercent === null && "sr-only",
        )}
      >
        {getStatusText(dictation)}
      </span>
      <ContextMenu>
        <ContextMenuTrigger className="flex">
          <AdaptiveTooltip>
            <AdaptiveTooltipTrigger asChild>
              <Button
                type="button"
                size="icon"
                className="bg-clip-border"
                variant={isRecording ? "default" : "outline"}
                disabled={isBusy || (disabled && !isRecording)}
                aria-label={label}
                onClick={toggle}
              >
                {isBusy ? (
                  <Spinner />
                ) : isRecording ? (
                  <span
                    ref={setLevelElement}
                    aria-hidden
                    className="flex size-4 items-center justify-center gap-0.5"
                  >
                    {LEVEL_BAR_HEIGHTS.map((height) => (
                      <span
                        key={height}
                        className="w-0.5 rounded-full bg-current transition-[height] duration-100 motion-reduce:transition-none"
                        style={{ height: `calc(20% + 80% * var(--level, 0) * ${height})` }}
                      />
                    ))}
                  </span>
                ) : (
                  <IconMicrophone />
                )}
              </Button>
            </AdaptiveTooltipTrigger>
            <AdaptiveTooltipContent>
              {label}
              <ShortcutKbd id="toggleDictation" />
            </AdaptiveTooltipContent>
          </AdaptiveTooltip>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuGroup>
            <ContextMenuItem variant="destructive" onSelect={() => setIsEnabled(false)}>
              Turn off dictation
            </ContextMenuItem>
          </ContextMenuGroup>
        </ContextMenuContent>
      </ContextMenu>
    </>
  );
}
