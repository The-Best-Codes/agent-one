import { IconArrowsMinimize, IconRestore } from "@tabler/icons-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useChatFunctions, useChatMessages, useChatStatus } from "@/contexts/chat/chat-hooks";
import { useModel, useUpdateModelConfig } from "@/contexts/model/model-hooks";
import { usePendingToolApproval } from "@/hooks/use-pending-tool-approval";
import {
  DEFAULT_COMPACTION_THRESHOLD,
  getCompactionThreshold,
  isCompactionPart,
  MAX_COMPACTION_THRESHOLD,
  MIN_COMPACTION_THRESHOLD,
} from "@/lib/ai/compaction";
import { formatPercent } from "@/lib/intl";

export const AutoCompactControls = ({ onCompact }: { onCompact?: () => void }) => {
  const { currentModelConfig } = useModel();
  const updateModelConfig = useUpdateModelConfig();
  const messages = useChatMessages();
  const { status } = useChatStatus();
  const { compact } = useChatFunctions();
  const hasPendingApproval = usePendingToolApproval();
  const [draggingValue, setDraggingValue] = useState<number | null>(null);

  const threshold = getCompactionThreshold(currentModelConfig);
  const isEnabled = threshold !== null;
  const displayValue = draggingValue ?? threshold ?? DEFAULT_COMPACTION_THRESHOLD;
  const isDefault = currentModelConfig.compactionThreshold === undefined;

  const lastMessage = messages.at(-1);
  const lastPart = lastMessage?.parts.at(-1);
  const canCompact =
    (status === "ready" || status === "error") &&
    lastMessage?.role === "assistant" &&
    !(lastPart && isCompactionPart(lastPart)) &&
    !hasPendingApproval;

  const setThreshold = (value: number | "off" | undefined) => {
    updateModelConfig({
      compactionThreshold: value === DEFAULT_COMPACTION_THRESHOLD ? undefined : value,
    });
  };

  return (
    <FieldGroup className="gap-3">
      <Field orientation="horizontal">
        <FieldContent>
          <FieldLabel htmlFor="autoCompact">Auto-compact</FieldLabel>
          <FieldDescription>
            Summarizes earlier parts of the chat once it uses this much of the context window, so
            long chats can keep going.
          </FieldDescription>
        </FieldContent>
        <Switch
          id="autoCompact"
          checked={isEnabled}
          onCheckedChange={(checked) => setThreshold(checked ? undefined : "off")}
        />
      </Field>
      {isEnabled && (
        <Field className="gap-1.5">
          <div className="flex min-h-6 items-center gap-1">
            <FieldLabel htmlFor="autoCompactThreshold">Compact at</FieldLabel>
            <span className="ml-auto tabular-nums">{formatPercent(displayValue / 100)}</span>
            {!isDefault && (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => setThreshold(undefined)}
                aria-label="Reset auto-compact"
                title="Reset auto-compact"
              >
                <IconRestore />
              </Button>
            )}
          </div>
          <Slider
            id="autoCompactThreshold"
            min={MIN_COMPACTION_THRESHOLD}
            max={MAX_COMPACTION_THRESHOLD}
            step={1}
            value={[displayValue]}
            onValueChange={(values) => setDraggingValue(values[0])}
            onValueCommit={(values) => {
              setDraggingValue(null);
              setThreshold(values[0]);
            }}
          />
        </Field>
      )}
      <Button
        variant="outline"
        size="sm"
        className="w-fit"
        disabled={!canCompact}
        onClick={() => {
          onCompact?.();
          void compact();
        }}
      >
        <IconArrowsMinimize data-icon="inline-start" />
        Compact now
      </Button>
    </FieldGroup>
  );
};
