import { IconTrash, IconWorld } from "@tabler/icons-react";
import { useAtom, useSetAtom } from "jotai";
import { useEffect, useState } from "react";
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
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import type { InstalledPlugin } from "@/lib/jotai/plugin-atoms";

import { ExtensionCredits } from "./components/extension-credits";
import { ExtensionIcon } from "./components/extension-icon";
import { PluginContentsList, PluginIssues } from "./components/plugin-contents";
import { ServerStatusDot } from "./components/server-status";
import { getServerStatus, openExtensionIdAtom, openPluginNameAtom } from "./model";
import { UninstallExtensionDialog } from "./uninstall-extension-dialog";
import { useExtensionActions } from "./use-extension-actions";
import { getPluginStatus, usePluginActions } from "./use-plugin-actions";

function PluginDetails({ plugin, onClose }: { plugin: InstalledPlugin; onClose: () => void }) {
  const { servers, loadStates, authStates } = useExtensionActions();
  const { togglePlugin, removePlugin } = usePluginActions();
  const openExtension = useSetAtom(openExtensionIdAtom);
  const [showUninstall, setShowUninstall] = useState(false);
  const status = getPluginStatus(plugin, servers, loadStates, authStates);
  const name = plugin.displayName;
  const links = [
    { label: "Publisher's privacy policy", href: plugin.privacyPolicyUrl },
    { label: "Publisher's terms", href: plugin.termsOfServiceUrl },
  ].filter((link) => link.href);

  return (
    <>
      <DialogHeader className="flex-row items-center gap-3">
        {plugin.iconUrl ? <ExtensionIcon name={name} src={plugin.iconUrl} size="lg" /> : null}
        <div className="flex min-w-0 flex-1 flex-col gap-1 pr-8">
          <div className="flex min-w-0 items-center gap-2">
            <DialogTitle className="min-w-0 truncate leading-normal" title={name}>
              {name}
            </DialogTitle>
            <Badge variant="outline" className="shrink-0">
              Plugin
            </Badge>
          </div>
          <DialogDescription className="flex min-w-0 items-center gap-1">
            <ServerStatusDot tone={status.tone} />
            <span className="truncate">{status.label}</span>
          </DialogDescription>
        </div>
      </DialogHeader>

      <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4">
        <div className="rounded-lg border">
          <Item size="xs">
            <ItemContent>
              <ItemTitle>
                <label htmlFor={`plugin-enabled-${plugin.name}`}>Turned on</label>
              </ItemTitle>
              <ItemDescription>Includes all of its skills and extensions.</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Switch
                id={`plugin-enabled-${plugin.name}`}
                checked={plugin.enabled}
                onCheckedChange={(enabled) => togglePlugin(plugin.name, enabled)}
              />
            </ItemActions>
          </Item>
          {plugin.description || plugin.author || plugin.version || links.length > 0 ? (
            <>
              <Separator />
              <div className="flex flex-col gap-1 p-3">
                {plugin.description ? (
                  <p className="text-sm wrap-anywhere">{plugin.description}</p>
                ) : null}
                <ExtensionCredits author={plugin.author} version={plugin.version} />
                {links.length > 0 ? (
                  <div className="flex flex-wrap gap-x-3">
                    {links.map((link) => (
                      <Button key={link.label} variant="link" size="xs" className="px-0" asChild>
                        <a href={link.href} target="_blank" rel="noopener noreferrer">
                          {link.label}
                        </a>
                      </Button>
                    ))}
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
        <PluginIssues issues={plugin.issues} />
        <PluginContentsList
          title="Extensions"
          items={servers
            .filter((server) => server.pluginName === plugin.name)
            .map((server) => {
              const serverStatus = getServerStatus(
                loadStates[server.id],
                authStates[server.id],
                server.enabled,
              );
              return {
                id: server.id,
                name: server.name,
                description: serverStatus.label,
                action: (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Details for ${server.name}`}
                    onClick={() => {
                      onClose();
                      openExtension(server.id);
                    }}
                  >
                    Details
                  </Button>
                ),
              };
            })}
        />
        <PluginContentsList
          title="Skills"
          items={plugin.skills.map((skill) => ({ ...skill, id: skill.name }))}
        />
      </div>

      <DialogFooter className="flex-row justify-end">
        <Button variant="destructive" size="sm" onClick={() => setShowUninstall(true)}>
          <IconTrash data-icon="inline-start" />
          Uninstall
        </Button>
        {plugin.websiteUrl ? (
          <Button variant="outline" size="sm" asChild>
            <a href={plugin.websiteUrl} target="_blank" rel="noopener noreferrer">
              <IconWorld data-icon="inline-start" />
              Website
            </a>
          </Button>
        ) : null}
      </DialogFooter>

      <UninstallExtensionDialog
        serverName={name}
        description="This removes the plugin, its skills and extensions, and any data it saved."
        open={showUninstall}
        onOpenChange={setShowUninstall}
        onCancel={() => setShowUninstall(false)}
        onConfirm={() => {
          removePlugin(plugin.name);
          toast.success(`${name} removed`);
          setShowUninstall(false);
          onClose();
        }}
      />
    </>
  );
}

export function PluginDetailsDialog() {
  const [openName, setOpenName] = useAtom(openPluginNameAtom);
  const { plugins } = usePluginActions();
  const current = plugins.find((plugin) => plugin.name === openName);
  const [shown, setShown] = useState(current);
  if (current && current !== shown) setShown(current);
  const plugin = current ?? shown;

  useEffect(() => () => setOpenName(null), [setOpenName]);

  return (
    <Dialog open={Boolean(current)} onOpenChange={(open) => !open && setOpenName(null)}>
      <DialogContent className="flex max-h-[90svh] flex-col gap-4">
        {plugin ? (
          <PluginDetails key={plugin.name} plugin={plugin} onClose={() => setOpenName(null)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
