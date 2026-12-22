import { IconClock, IconDots, IconRefresh } from "@tabler/icons-react";
import { useAtomValue } from "jotai";

import { RelativeTime } from "@/components/common/relative-time";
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

export function ModelListMenu() {
  const { hasDownloadedList, fetchedAt } = useAtomValue(modelListStatusAtom);
  const { isRefreshing, refresh } = useRefreshModelList();

  return (
    <DropdownMenu>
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
            {hasDownloadedList && fetchedAt ? (
              <>
                Refreshed <RelativeTime timestamp={fetchedAt} />
              </>
            ) : (
              "Never refreshed"
            )}
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
