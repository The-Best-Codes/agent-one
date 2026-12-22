import {
  IconArrowUpRight,
  IconDotsVertical,
  IconLogout,
  IconPackage,
  IconRefresh,
  IconTrash,
  IconWorld,
} from "@tabler/icons-react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { mcpLogout } from "@/lib/ai/tools/mcp/oauth";
import { getExtensionPageUrl } from "@/lib/extensions/manifest";
import {
  getExtensionSourceLabel,
  getInstalledExtensionMetadata,
  getValidWebsiteUrl,
} from "@/lib/extensions/metadata";
import { extensionLatestVersionsAtom, getExtensionUpdate } from "@/lib/extensions/updates";
import type { McpAuthState } from "@/lib/jotai/mcp-atoms";
import { installedPluginsAtom } from "@/lib/jotai/plugin-atoms";
import type { McpServerConfig } from "@/lib/settings/types";

import { ExtensionCredits } from "./components/extension-credits";
import { ExtensionIcon } from "./components/extension-icon";
import { ExtensionSettings, SignInButton } from "./components/extension-settings";
import { ServerStatusDot } from "./components/server-status";
import { getServerStatus, openExtensionIdAtom, openPluginNameAtom } from "./model";
import { UninstallExtensionDialog } from "./uninstall-extension-dialog";
import { useExtensionActions } from "./use-extension-actions";

function getAccountDescription(authState: McpAuthState): string | undefined {
  if (authState === "logged-in") return "You're signed in.";
  if (authState === "logged-out") return "Sign in so AgentOne can use it.";
  if (authState === "supports-oauth") return "Optional. Signing in may unlock more tools.";
  return undefined;
}

function ExtensionDetails({ server, onClose }: { server: McpServerConfig; onClose: () => void }) {
  const { loadStates, authStates, updateServer, removeServers, restartServer } =
    useExtensionActions();
  const [showUninstall, setShowUninstall] = useState(false);
  const [, setSearchParams] = useSearchParams();
  const openPlugin = useSetAtom(openPluginNameAtom);
  const plugin = useAtomValue(installedPluginsAtom).find((item) => item.name === server.pluginName);
  const update = getExtensionUpdate(server, useAtomValue(extensionLatestVersionsAtom));

  const metadata = getInstalledExtensionMetadata(server);
  const name = server.name || metadata?.displayName || "Custom extension";
  const tagline = metadata?.description;
  const pageUrl = getExtensionPageUrl(server);
  const websiteUrl = getValidWebsiteUrl(metadata?.websiteUrl);
  const source = plugin ? "Plugin" : getExtensionSourceLabel(metadata);
  const authState = authStates[server.id];
  const status = getServerStatus(loadStates[server.id], authState, server.enabled);
  const accountDescription =
    server.type === "http" && server.enabled ? getAccountDescription(authState) : undefined;

  return (
    <>
      <DialogHeader className="flex-row items-center gap-3">
        {metadata?.iconUrl ? <ExtensionIcon name={name} src={metadata.iconUrl} size="lg" /> : null}
        <div className="flex min-w-0 flex-1 flex-col gap-1 pr-8">
          <div className="flex min-w-0 items-center gap-2">
            <DialogTitle
              className="min-w-0 overflow-x-clip text-ellipsis whitespace-nowrap"
              title={name}
            >
              {name}
            </DialogTitle>
            {source ? (
              <Badge variant="outline" className="shrink-0">
                {source}
              </Badge>
            ) : null}
          </div>
          <DialogDescription className="flex min-w-0 items-center gap-1">
            <ServerStatusDot tone={status.tone} />
            <span className="truncate">{status.label}</span>
          </DialogDescription>
        </div>
      </DialogHeader>

      <ExtensionSettings
        server={server}
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="More options">
                <IconDotsVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-max">
              <DropdownMenuGroup>
                {server.enabled ? (
                  <DropdownMenuItem onSelect={() => restartServer(server.id)}>
                    <IconRefresh />
                    Restart
                  </DropdownMenuItem>
                ) : null}
                {plugin ? (
                  <DropdownMenuItem
                    onSelect={() => {
                      onClose();
                      openPlugin(plugin.name);
                    }}
                  >
                    <IconPackage />
                    View plugin
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem variant="destructive" onSelect={() => setShowUninstall(true)}>
                    <IconTrash />
                    Uninstall
                  </DropdownMenuItem>
                )}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        }
        overviewFooter={
          websiteUrl || pageUrl ? (
            <DialogFooter className="flex-row justify-end">
              <div className="flex gap-2">
                {websiteUrl ? (
                  <Button variant="outline" size="sm" asChild>
                    <a href={websiteUrl} target="_blank" rel="noopener noreferrer">
                      <IconWorld data-icon="inline-start" />
                      Website
                    </a>
                  </Button>
                ) : null}
                {pageUrl ? (
                  <Button variant="outline" size="sm" asChild>
                    <a href={pageUrl} target="_blank" rel="noopener noreferrer">
                      agent-one.dev
                      <IconArrowUpRight data-icon="inline-end" />
                    </a>
                  </Button>
                ) : null}
              </div>
            </DialogFooter>
          ) : null
        }
        overview={
          <div className="flex flex-col gap-4">
            <div className="rounded-lg border">
              {update ? (
                <>
                  <Item size="xs">
                    <ItemContent>
                      <ItemTitle>Update available</ItemTitle>
                      <ItemDescription>{`Version ${update.version} is ready to install.`}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Button
                        size="sm"
                        onClick={() => {
                          onClose();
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
                    </ItemActions>
                  </Item>
                  <Separator />
                </>
              ) : null}
              <Item size="xs">
                <ItemContent>
                  <ItemTitle>
                    <label htmlFor={`enabled-${server.id}`}>Turned on</label>
                  </ItemTitle>
                  {plugin?.enabled === false ? (
                    <ItemDescription>{`Turn on the ${plugin.displayName} plugin to use this.`}</ItemDescription>
                  ) : null}
                </ItemContent>
                <ItemActions>
                  <Switch
                    id={`enabled-${server.id}`}
                    checked={server.enabled}
                    disabled={plugin?.enabled === false}
                    onCheckedChange={(enabled) => updateServer(server.id, { enabled })}
                  />
                </ItemActions>
              </Item>
              {accountDescription && server.type === "http" ? (
                <>
                  <Separator />
                  <Item size="xs">
                    <ItemContent>
                      <ItemTitle>Account</ItemTitle>
                      <ItemDescription>{accountDescription}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      {authState === "logged-in" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void mcpLogout(server.id, server.name)}
                        >
                          <IconLogout data-icon="inline-start" />
                          Sign out
                        </Button>
                      ) : (
                        <SignInButton server={server} />
                      )}
                    </ItemActions>
                  </Item>
                </>
              ) : null}
              {tagline || metadata?.author || metadata?.version ? (
                <>
                  <Separator />
                  <div className="flex flex-col gap-1 p-3">
                    {tagline ? <p className="text-sm wrap-anywhere">{tagline}</p> : null}
                    <ExtensionCredits author={metadata?.author} version={metadata?.version} />
                  </div>
                </>
              ) : null}
            </div>
          </div>
        }
      />

      <UninstallExtensionDialog
        serverName={name}
        open={showUninstall}
        onOpenChange={setShowUninstall}
        onCancel={() => setShowUninstall(false)}
        onConfirm={() => {
          removeServers([server.id]);
          toast.success(`${name} removed`);
          setShowUninstall(false);
          onClose();
        }}
      />
    </>
  );
}

export function ExtensionDetailsDialog() {
  const [openId, setOpenId] = useAtom(openExtensionIdAtom);
  const { servers } = useExtensionActions();
  const current = servers.find((item) => item.id === openId);
  const [shown, setShown] = useState(current);
  if (current && current !== shown) setShown(current);
  const server = current ?? shown;
  const open = Boolean(current);

  useEffect(() => {
    if (openId && !servers.some((item) => item.id === openId)) setOpenId(null);
  }, [openId, servers, setOpenId]);

  useEffect(() => () => setOpenId(null), [setOpenId]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && setOpenId(null)}>
      <DialogContent className="flex h-128 max-h-[90svh] flex-col gap-4">
        {server ? (
          <ExtensionDetails key={server.id} server={server} onClose={() => setOpenId(null)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
