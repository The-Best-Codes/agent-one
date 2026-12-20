import { IconClock, IconDots, IconRefresh } from "@tabler/icons-react";
import { useAtomValue } from "jotai";
import { useEffect, useReducer, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { useRefreshModelList } from "@/hooks/use-refresh-model-list";
import { modelListStatusAtom } from "@/lib/ai/models/model-list";
import { formatRelativeTime } from "@/lib/format-relative-time";

export function ModelListMenu() {
  const [open, setOpen] = useState(false);
  const { hasDownloadedList, fetchedAt } = useAtomValue(modelListStatusAtom);
  const { isRefreshing, refresh } = useRefreshModelList();
  const [, tick] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    if (!open) return;
    const interval = setInterval(tick, 15_000);
    return () => clearInterval(interval);
  }, [open]);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Model list options">
          <IconDots />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Model List</DropdownMenuLabel>
          <DropdownMenuItem
            disabled={isRefreshing}
            onSelect={(event) => {
              event.preventDefault();
              void refresh();
            }}
          >
            {isRefreshing ? <Spinner /> : <IconRefresh />}
            {isRefreshing ? "Refreshing..." : "Refresh"}
          </DropdownMenuItem>
          <DropdownMenuItem disabled>
            <IconClock />
            {hasDownloadedList && fetchedAt
              ? `Refreshed ${formatRelativeTime(fetchedAt)}`
              : "Never refreshed"}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
