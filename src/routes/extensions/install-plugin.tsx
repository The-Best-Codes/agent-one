import { IconAlertTriangle, IconInfoCircle } from "@tabler/icons-react";
import { useSetAtom } from "jotai";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { discardPlugin, type PluginPackage, type PluginServer } from "@/lib/extensions/plugins";
import { getLogger } from "@/lib/logger";
import { isCommandAvailable } from "@/lib/run-command";

import { InstallHeader } from "./components/install-dialog";
import { PluginContentsList, PluginIssues } from "./components/plugin-contents";
import { openPluginNameAtom } from "./model";
import { getPluginContents, usePluginActions } from "./use-plugin-actions";

const logger = getLogger(import.meta.url);

const COMMAND_NAME = /^[\w.+-]+$/;

function getServerSummary({ definition }: PluginServer): string {
  return definition.type === "stdio"
    ? `Runs on this device: ${[definition.command, ...(definition.args ?? [])].join(" ")}`
    : `Connects to ${definition.url}`;
}

function useMissingCommands(servers: PluginServer[]): string[] {
  const [missing, setMissing] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const commands = new Set(
      servers.flatMap(({ definition }) =>
        definition.type === "stdio" && COMMAND_NAME.test(definition.command)
          ? [definition.command]
          : [],
      ),
    );
    void Promise.all(
      [...commands].map(async (command) => ((await isCommandAvailable(command)) ? [] : [command])),
    ).then((results) => {
      if (active) setMissing(results.flat());
    });
    return () => {
      active = false;
    };
  }, [servers]);

  return missing;
}

function InstallPluginBody({
  pluginPackage,
  onClose,
}: {
  pluginPackage: PluginPackage;
  onClose: () => void;
}) {
  const { plugin, servers } = pluginPackage;
  const { plugins, installPlugin } = usePluginActions();
  const openPlugin = useSetAtom(openPluginNameAtom);
  const [trusted, setTrusted] = useState(false);
  const [installing, setInstalling] = useState(false);
  const missing = useMissingCommands(servers);
  const [existing] = useState(() => plugins.find((item) => item.name === plugin.name));
  const isEmpty = plugin.skills.length === 0 && servers.length === 0;

  const cancel = () => {
    if (installing) return;
    void discardPlugin(pluginPackage.stagingId).catch(() => undefined);
    onClose();
  };

  const install = async () => {
    setInstalling(true);
    try {
      await installPlugin(pluginPackage);
      toast.success(`${plugin.displayName} ${existing ? "updated" : "installed"}`);
      openPlugin(plugin.name);
    } catch (error) {
      logger.error("Failed to install plugin", error);
      toast.error(`Couldn't ${existing ? "update" : "install"} ${plugin.displayName}`, {
        description: String(error),
      });
    }
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && cancel()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <InstallHeader
          name={plugin.displayName}
          details={{ ...plugin, installedVersion: existing?.version }}
          updating={Boolean(existing)}
          summary={getPluginContents(plugin.skills.length, servers.length)}
        />
        <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-1">
          <Alert variant="destructive">
            <IconAlertTriangle />
            <AlertTitle>Only install this if you trust where it came from</AlertTitle>
            <AlertDescription>
              Plugins can run programs, read or change files on your device, and give your agent
              instructions. If a website, message, or someone you don't know told you to install it,
              don't.
            </AlertDescription>
          </Alert>
          {existing ? (
            <Alert>
              <IconInfoCircle />
              <AlertTitle>{`This replaces ${existing.displayName}`}</AlertTitle>
              <AlertDescription>
                Settings and keys you added to its extensions may be shared with the new version.
              </AlertDescription>
            </Alert>
          ) : null}
          {missing.length > 0 ? (
            <Alert variant="destructive">
              <IconAlertTriangle />
              <AlertTitle>{`Not installed on this device: ${missing.join(", ")}`}</AlertTitle>
              <AlertDescription>
                You can still install the plugin, but parts of it won't work until you add what's
                missing.
              </AlertDescription>
            </Alert>
          ) : null}
          <PluginIssues issues={plugin.issues} />
          <PluginContentsList
            title="Extensions"
            showFullDescriptions
            items={servers.map((server) => ({
              id: server.key,
              name: server.key,
              description: getServerSummary(server),
            }))}
          />
          <PluginContentsList
            title="Skills"
            items={plugin.skills.map((skill) => ({ ...skill, id: skill.name }))}
          />
        </div>
        <Field orientation="horizontal">
          <Checkbox
            id="install-plugin-trust"
            checked={trusted}
            disabled={installing || isEmpty}
            onCheckedChange={(checked) => setTrusted(checked === true)}
          />
          <FieldLabel htmlFor="install-plugin-trust">
            I trust the developer of this plugin
          </FieldLabel>
        </Field>
        <DialogFooter>
          <Button variant="outline" disabled={installing} onClick={cancel}>
            Cancel
          </Button>
          <Button disabled={!trusted || installing || isEmpty} onClick={() => void install()}>
            {installing ? <Spinner data-icon="inline-start" /> : null}
            {existing ? "Update" : "Install"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function InstallPlugin({
  pluginPackage,
  onClose,
}: {
  pluginPackage?: PluginPackage;
  onClose: () => void;
}) {
  return pluginPackage ? (
    <InstallPluginBody
      key={pluginPackage.stagingId}
      pluginPackage={pluginPackage}
      onClose={onClose}
    />
  ) : null;
}
