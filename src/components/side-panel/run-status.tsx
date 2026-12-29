import { IconCircleCheck, IconCircleMinus, IconCircleX } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { formatDuration } from "@/lib/intl";
import type { RunStatus, RunTone } from "@/lib/run-status";
import { cn } from "@/lib/utils";

const startTimeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });

function useNow(isTicking: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!isTicking) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [isTicking]);
  return now;
}

function ElapsedTime({ startedAt }: { startedAt: number }) {
  const now = useNow(true);
  return formatDuration(now - startedAt);
}

function RunStatusIcon({
  tone,
  className,
  ...props
}: {
  tone: RunTone;
  className?: string;
  "data-icon"?: string;
}) {
  if (tone === "running") return <Spinner size="sm" {...props} />;
  const Icon =
    tone === "success" ? IconCircleCheck : tone === "error" ? IconCircleX : IconCircleMinus;
  return <Icon className={className} {...props} />;
}

export function RunStatusText({ status, startedAt }: { status: RunStatus; startedAt?: number }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center gap-1.5 text-xs whitespace-nowrap tabular-nums",
        status.tone === "running" && "text-foreground",
        status.tone === "error" && "text-destructive",
        (status.tone === "success" || status.tone === "neutral") && "text-muted-foreground",
      )}
    >
      <RunStatusIcon tone={status.tone} className="size-3.5 shrink-0" />
      {status.showsElapsed && startedAt !== undefined ? (
        <ElapsedTime startedAt={startedAt} />
      ) : (
        status.label
      )}
    </span>
  );
}

function RunTiming({
  status,
  startedAt,
  endedAt,
}: {
  status: RunStatus;
  startedAt: number;
  endedAt?: number | null;
}) {
  const isRunning = status.tone === "running";
  const now = useNow(isRunning);
  const started = `${status.text} · started ${startTimeFormat.format(startedAt)}`;
  if (isRunning) return `${started} · ${formatDuration(now - startedAt)} so far`;
  if (endedAt) return `${started} · took ${formatDuration(endedAt - startedAt)}`;
  return started;
}

export function RunStatusBadge({
  status,
  startedAt,
  endedAt,
}: {
  status: RunStatus;
  startedAt?: number;
  endedAt?: number | null;
}) {
  const hasTiming = startedAt !== undefined;
  const badge = (
    <Badge
      variant={status.tone === "error" ? "destructive" : "secondary"}
      tabIndex={hasTiming ? 0 : undefined}
    >
      <RunStatusIcon tone={status.tone} data-icon="inline-start" />
      {status.label}
    </Badge>
  );
  if (!hasTiming) return badge;

  return (
    <AdaptiveTooltip>
      <AdaptiveTooltipTrigger asChild>{badge}</AdaptiveTooltipTrigger>
      <AdaptiveTooltipContent side="bottom">
        <RunTiming status={status} startedAt={startedAt} endedAt={endedAt} />
      </AdaptiveTooltipContent>
    </AdaptiveTooltip>
  );
}
