import {
  IconChevronDown,
  IconFileImport,
  IconFileZip,
  IconFilter,
  IconFolder,
  IconRefresh,
  IconPlus,
  IconPuzzle,
  IconSearch,
  IconTerminal2,
  IconWorld,
} from "@tabler/icons-react";
import fuzzysort from "fuzzysort";
import { useAtomValue, useSetAtom } from "jotai";
import { useMemo, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router";

import { SearchInput } from "@/components/common/search-input";
import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Switch } from "@/components/ui/switch";
import { mcpLogin } from "@/lib/ai/tools/mcp/oauth";
import { AGENT_ONE_EXTENSIONS_URL } from "@/lib/constants";
import { getExtensionSourceLabel, getInstalledExtensionMetadata } from "@/lib/extensions/metadata";
import { extensionLatestVersionsAtom, getExtensionUpdate } from "@/lib/extensions/updates";
import { formatCount } from "@/lib/intl";
import type { McpServerConfig } from "@/lib/settings/types";

import { ExtensionIcon } from "./components/extension-icon";
import { PluginCard } from "./components/plugin-card";
import { ServerStatusDot } from "./components/server-status";
import {
  type AddCustomChoice,
  getServerStatus,
  openExtensionIdAtom,
  type ServerStatusTone,
} from "./model";
import { useExtensionActions } from "./use-extension-actions";
import { getPluginStatus, usePluginActions } from "./use-plugin-actions";

const FILTERS = [
  { id: "all", label: "All extensions" },
  { id: "updates", label: "Updates available" },
  { id: "attention", label: "Needs attention" },
  { id: "on", label: "Turned on" },
  { id: "off", label: "Turned off" },
  { id: "local", label: "Runs on this device" },
  { id: "online", label: "Connects online" },
] as const;

type ExtensionFilter = (typeof FILTERS)[number]["id"];

function matchesFilter(
  filter: ExtensionFilter,
  row: { server: McpServerConfig; update?: { id: string }; tone: ServerStatusTone },
): boolean {
  if (filter === "updates") return Boolean(row.update);
  if (filter === "attention") return row.tone === "error" || row.tone === "warn";
  if (filter === "on") return row.server.enabled;
  if (filter === "off") return !row.server.enabled;
  if (filter === "local") return row.server.type === "stdio";
  if (filter === "online") return row.server.type === "http";
  return true;
}

export default function InstalledRoute() {
  const { servers, loadStates, authStates, updateServer } = useExtensionActions();
  const openExtension = useSetAtom(openExtensionIdAtom);
  const { plugins, togglePlugin } = usePluginActions();
  const latestVersions = useAtomValue(extensionLatestVersionsAtom);
  const addCustom = useOutletContext<(choice: AddCustomChoice) => void>();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ExtensionFilter>("all");
  const [, setSearchParams] = useSearchParams();

  const rows = useMemo(
    () =>
      servers.map((server) => {
        const metadata = getInstalledExtensionMetadata(server);
        return {
          server,
          name: server.name || metadata?.displayName || "Custom extension",
          description:
            metadata?.description || (server.type === "stdio" ? server.command : server.url),
          iconUrl: metadata?.iconUrl,
          source: getExtensionSourceLabel(metadata),
          update: getExtensionUpdate(server, latestVersions),
          tone: getServerStatus(loadStates[server.id], authStates[server.id], server.enabled).tone,
        };
      }),
    [servers, latestVersions, loadStates, authStates],
  );

  const pluginsByName = useMemo(
    () => new Map(plugins.map((plugin) => [plugin.name, plugin])),
    [plugins],
  );
  const updateCount = rows.filter((row) => row.update).length;
  const filtered = rows.filter((row) => matchesFilter(filter, row));
  const filterLabel = FILTERS.find((item) => item.id === filter)?.label;
  const text = query.trim();
  const narrowed = Boolean(text) || filter !== "all";
  const visible = text
    ? filtered
        .map((row) => ({
          row,
          score:
            fuzzysort.single(text, `${row.name} ${row.description} ${row.server.id}`)?.score ?? 0,
        }))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((item) => item.row)
    : filtered;
  const visiblePlugins = plugins.filter((plugin) => {
    const { tone } = getPluginStatus(plugin, servers, loadStates, authStates);
    const matches =
      filter === "all" ||
      (filter === "on" && plugin.enabled) ||
      (filter === "off" && !plugin.enabled) ||
      (filter === "attention" && (tone === "error" || tone === "warn"));
    return (
      matches &&
      (!text ||
        fuzzysort.single(
          text,
          `${plugin.displayName} ${plugin.description ?? ""} ${plugin.name}`,
        ) !== null)
    );
  });
  const nothingVisible = visible.length === 0 && visiblePlugins.length === 0;

  return (
    <>
      <div className="flex items-center gap-2">
        <ButtonGroup className="flex-1">
          <SearchInput
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search installed extensions"
            aria-label="Search installed extensions"
            containerClassName="flex-1"
            className="rounded-r-none"
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="relative"
                aria-label={filter === "all" ? "Filter extensions" : `Filter: ${filterLabel}`}
              >
                <IconFilter />
                {filter !== "all" && (
                  <span className="bg-primary absolute top-0.5 right-0.5 size-1.5 rounded-full" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-48">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Show</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={filter}
                  onValueChange={(value) => setFilter(value as ExtensionFilter)}
                >
                  {FILTERS.map((item) => (
                    <DropdownMenuRadioItem key={item.id} value={item.id}>
                      {item.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button>
              Add Custom
              <IconChevronDown data-icon="inline-end" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto min-w-48">
            <DropdownMenuGroup>
              <DropdownMenuItem onSelect={() => addCustom("http")}>
                <IconWorld />
                HTTP (Remote)
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => addCustom("stdio")}>
                <IconTerminal2 />
                STDIO (Local)
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => addCustom("import")}>
              <IconFileImport />
              Import File (.mcpb)
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onSelect={() => addCustom("plugin-folder")}>
                <IconFolder />
                Plugin Folder
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => addCustom("plugin-file")}>
                <IconFileZip />
                Plugin File (.zip)
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {updateCount && filter !== "updates" ? (
        <Alert>
          <IconRefresh />
          <AlertTitle>
            {formatCount(updateCount, {
              one: "extension has an update",
              other: "extensions have updates",
            })}
          </AlertTitle>
          <AlertDescription>Update to get the latest fixes and features.</AlertDescription>
          <AlertAction>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery("");
                setFilter("updates");
              }}
            >
              Review
            </Button>
          </AlertAction>
        </Alert>
      ) : null}

      {rows.length === 0 && plugins.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconPuzzle />
            </EmptyMedia>
            <EmptyTitle>No extensions yet</EmptyTitle>
            <EmptyDescription>
              Extensions give your agent new tools. Find some on the AgentOne website.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <a href={AGENT_ONE_EXTENSIONS_URL} target="_blank" rel="noopener noreferrer">
                <IconSearch data-icon="inline-start" />
                Browse extensions
              </a>
            </Button>
          </EmptyContent>
        </Empty>
      ) : !text && nothingVisible ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconFilter />
            </EmptyMedia>
            <EmptyTitle>Nothing to show</EmptyTitle>
            <EmptyDescription>{`None of your extensions match "${filterLabel}".`}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => setFilter("all")}>
              Show all extensions
            </Button>
          </EmptyContent>
        </Empty>
      ) : text && nothingVisible ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconPuzzle />
            </EmptyMedia>
            <EmptyTitle>No matching extensions</EmptyTitle>
            <EmptyDescription>
              Nothing installed matches your search. Try looking for it on the AgentOne website.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <a
                href={`${AGENT_ONE_EXTENSIONS_URL}?${new URLSearchParams({ q: text }).toString()}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <IconSearch data-icon="inline-start" />
                Search for new extensions
              </a>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {narrowed ? null : (
            <li className="min-w-0">
              <a
                href={AGENT_ONE_EXTENSIONS_URL}
                className="group focus-visible:ring-ring/50 flex h-full rounded-xl outline-none focus-visible:ring-3"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Empty className="group-hover:bg-muted/50 border p-4 transition-colors">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <IconPlus />
                    </EmptyMedia>
                    <EmptyTitle>Add extension</EmptyTitle>
                    <EmptyDescription>Find more on the AgentOne website.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </a>
            </li>
          )}
          {visiblePlugins.map((plugin) => (
            <li key={`plugin:${plugin.name}`} className="min-w-0">
              <PluginCard
                plugin={plugin}
                status={getPluginStatus(plugin, servers, loadStates, authStates)}
                onToggle={(enabled) => togglePlugin(plugin.name, enabled)}
              />
            </li>
          ))}
          {visible.map((row) => {
            const { server, update } = row;
            const plugin = server.pluginName ? pluginsByName.get(server.pluginName) : undefined;
            const pluginOff = plugin?.enabled === false;
            const status = getServerStatus(
              loadStates[server.id],
              authStates[server.id],
              server.enabled,
            );
            return (
              <li key={server.id} className="min-w-0">
                <Card className="h-full">
                  <CardHeader>
                    <CardTitle className="min-w-0">
                      <button
                        type="button"
                        onClick={() => openExtension(server.id)}
                        className="group/link focus-visible:ring-ring/50 flex w-fit max-w-full items-center gap-2 rounded-sm outline-none focus-visible:ring-3"
                      >
                        {row.iconUrl ? <ExtensionIcon name={row.name} src={row.iconUrl} /> : null}
                        <span className="group-hover/link:text-link truncate text-lg group-hover/link:underline">
                          {row.name}
                        </span>
                      </button>
                    </CardTitle>
                    <CardDescription className="line-clamp-2 wrap-anywhere">
                      {row.description}
                    </CardDescription>
                    {row.source ? (
                      <CardAction>
                        <Badge variant="outline" className="max-w-32">
                          <span className="truncate">{plugin?.displayName ?? row.source}</span>
                        </Badge>
                      </CardAction>
                    ) : null}
                  </CardHeader>
                  <CardFooter className="mt-auto gap-3">
                    <div className="flex shrink-0 gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Details for ${row.name}`}
                        onClick={() => openExtension(server.id)}
                      >
                        Details
                      </Button>
                      {update ? (
                        <Button
                          size="sm"
                          aria-label={`Update ${row.name}`}
                          onClick={() => {
                            setSearchParams(
                              (previous) => {
                                previous.set("install", update.id);
                                return previous;
                              },
                              { replace: true },
                            );
                          }}
                        >
                          Update
                        </Button>
                      ) : null}
                    </div>
                    <AdaptiveTooltip>
                      <AdaptiveTooltipTrigger asChild>
                        <span className="text-muted-foreground flex min-w-0 items-center gap-1 text-xs">
                          <ServerStatusDot tone={status.tone} />
                          <span className="truncate">{status.label}</span>
                        </span>
                      </AdaptiveTooltipTrigger>
                      <AdaptiveTooltipContent className="max-w-xs wrap-anywhere">
                        {pluginOff
                          ? `Turn on the ${plugin.displayName} plugin to use this.`
                          : status.description}
                      </AdaptiveTooltipContent>
                    </AdaptiveTooltip>
                    {status.tone === "ok" &&
                    server.type === "http" &&
                    authStates[server.id] === "supports-oauth" ? (
                      <span className="text-muted-foreground -ml-2 flex shrink-0 items-center gap-1 text-xs">
                        <span aria-hidden>·</span>
                        <button
                          type="button"
                          className="inline-link focus-visible:ring-ring/50 rounded-sm outline-none focus-visible:ring-3"
                          onClick={() => void mcpLogin(server.id, server.url, server.name)}
                        >
                          Sign in
                        </button>
                      </span>
                    ) : null}
                    <Switch
                      className="ml-auto"
                      checked={server.enabled}
                      disabled={pluginOff}
                      aria-label={`Turn ${row.name} on or off`}
                      onCheckedChange={(enabled) => updateServer(server.id, { enabled })}
                    />
                  </CardFooter>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
