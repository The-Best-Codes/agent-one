import { useSetAtom } from "jotai";

import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import type { InstalledPlugin } from "@/lib/jotai/plugin-atoms";

import { openPluginNameAtom, type ServerStatus } from "../model";
import { ExtensionIcon } from "./extension-icon";
import { ServerStatusDot } from "./server-status";

export function PluginCard({
  plugin,
  status,
  onToggle,
}: {
  plugin: InstalledPlugin;
  status: ServerStatus;
  onToggle: (enabled: boolean) => void;
}) {
  const openPlugin = useSetAtom(openPluginNameAtom);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="min-w-0">
          <button
            type="button"
            onClick={() => openPlugin(plugin.name)}
            className="group/link focus-visible:ring-ring/50 flex w-fit max-w-full items-center gap-2 rounded-sm outline-none focus-visible:ring-3"
          >
            {plugin.iconUrl ? (
              <ExtensionIcon name={plugin.displayName} src={plugin.iconUrl} />
            ) : null}
            <span className="group-hover/link:text-link truncate text-lg group-hover/link:underline">
              {plugin.displayName}
            </span>
          </button>
        </CardTitle>
        <CardDescription className="line-clamp-2 wrap-anywhere">
          {plugin.description}
        </CardDescription>
        <CardAction>
          <Badge variant="outline">Plugin</Badge>
        </CardAction>
      </CardHeader>
      <CardFooter className="mt-auto gap-3">
        <Button
          variant="outline"
          size="sm"
          aria-label={`Details for ${plugin.displayName}`}
          onClick={() => openPlugin(plugin.name)}
        >
          Details
        </Button>
        <AdaptiveTooltip>
          <AdaptiveTooltipTrigger asChild>
            <span className="text-muted-foreground flex min-w-0 items-center gap-1 text-xs">
              <ServerStatusDot tone={status.tone} />
              <span className="truncate">{status.label}</span>
            </span>
          </AdaptiveTooltipTrigger>
          <AdaptiveTooltipContent className="max-w-xs wrap-anywhere">
            {status.description}
          </AdaptiveTooltipContent>
        </AdaptiveTooltip>
        <Switch
          className="ml-auto"
          checked={plugin.enabled}
          aria-label={`Turn ${plugin.displayName} on or off`}
          onCheckedChange={onToggle}
        />
      </CardFooter>
    </Card>
  );
}
