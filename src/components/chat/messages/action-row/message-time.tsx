import { RelativeTime } from "@/components/common/relative-time";
import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { formatFullDateTime } from "@/lib/intl";

export function MessageTime({ timestamp }: { timestamp: number }) {
  return (
    <AdaptiveTooltip>
      <AdaptiveTooltipTrigger asChild>
        <span className="px-1 text-xs leading-none whitespace-nowrap tabular-nums">
          <RelativeTime timestamp={timestamp} />
        </span>
      </AdaptiveTooltipTrigger>
      <AdaptiveTooltipContent side="bottom">{formatFullDateTime(timestamp)}</AdaptiveTooltipContent>
    </AdaptiveTooltip>
  );
}
