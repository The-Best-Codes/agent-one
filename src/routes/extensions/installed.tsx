import {
  IconChevronDown,
  IconFileImport,
  IconPlus,
  IconPuzzle,
  IconSearch,
  IconTerminal2,
  IconWorld,
} from "@tabler/icons-react";
import fuzzysort from "fuzzysort";
import { useAtomValue, useSetAtom } from "jotai";
import { useMemo, useState } from "react";
import { useOutletContext } from "react-router";

import { SearchInput } from "@/components/common/search-input";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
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

import { ExtensionIcon } from "./components/extension-icon";
import { ServerStatusDot } from "./components/server-status";
import { type AddCustomChoice, getServerStatus, openExtensionIdAtom } from "./model";
import { useExtensionActions } from "./use-extension-actions";

export default function InstalledRoute() {
  const { servers, loadStates, authStates, updateServer } = useExtensionActions();
  const openExtension = useSetAtom(openExtensionIdAtom);
  const latestVersions = useAtomValue(extensionLatestVersionsAtom);
  const addCustom = useOutletContext<(choice: AddCustomChoice) => void>();
  const [query, setQuery] = useState("");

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
          hasUpdate: Boolean(getExtensionUpdate(server, latestVersions)),
        };
      }),
    [servers, latestVersions],
  );

  const text = query.trim();
  const visible = text
    ? rows
        .map((row) => ({
          row,
          score:
            fuzzysort.single(text, `${row.name} ${row.description} ${row.server.id}`)?.score ?? 0,
        }))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((item) => item.row)
    : rows;

  return (
    <>
      <div className="flex items-center gap-2">
        <SearchInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search installed extensions"
          aria-label="Search installed extensions"
          containerClassName="flex-1"
        />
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
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {rows.length === 0 ? (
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
      ) : text && visible.length === 0 ? (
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
          {text ? null : (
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
          {visible.map((row) => {
            const { server } = row;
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
                        <span className="truncate text-lg group-hover/link:underline">
                          {row.name}
                        </span>
                      </button>
                    </CardTitle>
                    <CardDescription className="line-clamp-2 wrap-anywhere">
                      {row.description}
                    </CardDescription>
                    {row.source || row.hasUpdate ? (
                      <CardAction className="flex gap-1.5">
                        {row.hasUpdate ? <Badge>Update available</Badge> : null}
                        {row.source ? <Badge variant="outline">{row.source}</Badge> : null}
                      </CardAction>
                    ) : null}
                  </CardHeader>
                  <CardFooter className="mt-auto gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Details for ${row.name}`}
                      onClick={() => openExtension(server.id)}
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
                    {status.tone === "ok" &&
                    server.type === "http" &&
                    authStates[server.id] === "supports-oauth" ? (
                      <span className="text-muted-foreground -ml-2 flex shrink-0 items-center gap-1 text-xs">
                        <span aria-hidden>·</span>
                        <button
                          type="button"
                          className="hover:text-foreground focus-visible:ring-ring/50 rounded-sm underline underline-offset-4 outline-none focus-visible:ring-3"
                          onClick={() => void mcpLogin(server.id, server.url, server.name)}
                        >
                          Sign in
                        </button>
                      </span>
                    ) : null}
                    <Switch
                      className="ml-auto"
                      checked={server.enabled}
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
