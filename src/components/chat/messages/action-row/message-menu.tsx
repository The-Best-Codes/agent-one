import {
  IconArrowsSplit,
  IconCoins,
  IconCpu,
  IconCurrencyDollar,
  IconDots,
  IconStopwatch,
} from "@tabler/icons-react";
import type { UIMessage } from "ai";
import { useAtomValue } from "jotai";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useChatStatus } from "@/contexts/chat/chat-hooks";
import { modelNamesAtom } from "@/hooks/ai/use-model-catalog";
import {
  calculateChatUsageFromMessages,
  type ChatMessageMetadata,
  type ChatUsageSummary,
} from "@/lib/ai/chat-usage";
import { formatCost, formatCount, formatDuration } from "@/lib/intl";

interface MessageMenuProps {
  message: UIMessage;
  onBranch: () => void;
}

export function MessageMenu(props: MessageMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button className="size-6" size="icon-sm" variant="ghost" aria-label="More">
          <IconDots data-icon="inline-start" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto max-w-80 min-w-48">
        <MessageMenuItems {...props} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function getMessageCost(
  { totalTokens, totalCostUsd, hasUnknownCost }: ChatUsageSummary,
  modelId: string | undefined,
): string | undefined {
  if (modelId?.startsWith("agent-one-")) return undefined;
  if (totalTokens === 0 || (hasUnknownCost && totalCostUsd <= 0)) return undefined;
  return `${hasUnknownCost ? "≥ " : ""}${formatCost(totalCostUsd)}`;
}

function MessageMenuItems({ message, onBranch }: MessageMenuProps) {
  const { status } = useChatStatus();
  const modelNames = useAtomValue(modelNamesAtom);
  const metadata = (message.metadata ?? {}) as ChatMessageMetadata;
  const { durationMs, modelId } = metadata;
  const modelName = modelId && modelNames.get(modelId);
  const usage = calculateChatUsageFromMessages([
    { ...message, metadata: { ...metadata, usage: metadata.totalUsage } },
  ]);
  const { totalTokens } = usage;
  const cost = getMessageCost(usage, modelId);
  const hasDetails = durationMs !== undefined || modelName || totalTokens > 0 || cost;

  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuItem
          disabled={status === "streaming" || status === "submitted"}
          onSelect={onBranch}
        >
          <IconArrowsSplit />
          Branch conversation
        </DropdownMenuItem>
      </DropdownMenuGroup>
      {hasDetails && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            {durationMs !== undefined && (
              <DropdownMenuItem disabled>
                <IconStopwatch />
                Took {formatDuration(durationMs)}
              </DropdownMenuItem>
            )}
            {modelName && (
              <DropdownMenuItem disabled>
                <IconCpu />
                <span className="min-w-0 wrap-anywhere">{modelName}</span>
              </DropdownMenuItem>
            )}
            {totalTokens > 0 && (
              <DropdownMenuItem disabled>
                <IconCoins />
                {formatCount(totalTokens, { one: "token", other: "tokens" })}
              </DropdownMenuItem>
            )}
            {cost && (
              <DropdownMenuItem disabled>
                <IconCurrencyDollar />
                {cost} (estimated)
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
        </>
      )}
    </>
  );
}
