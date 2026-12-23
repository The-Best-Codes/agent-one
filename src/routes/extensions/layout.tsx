import { IconArrowLeft } from "@tabler/icons-react";
import { open as openFile } from "@tauri-apps/plugin-dialog";
import { useSetAtom } from "jotai";
import { useCallback, useMemo, useRef, useState } from "react";
import { Outlet, useSearchParams } from "react-router";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useBack } from "@/hooks/use-back";
import { setMcpOAuthClient } from "@/lib/ai/tools/mcp/oauth";
import { type McpServerType } from "@/lib/settings/types";

import { AddServerDialog } from "./add-server-dialog";
import { ExtensionDetailsDialog } from "./extension-details-dialog";
import { InstallFromFile } from "./install-from-file";
import { InstallFromLink } from "./install-from-link";
import { InstallPlugin } from "./install-plugin";
import { type AddCustomChoice, openExtensionIdAtom } from "./model";
import { PluginDetailsDialog } from "./plugin-details-dialog";
import { useExtensionActions } from "./use-extension-actions";
import { usePluginInstaller } from "./use-plugin-installer";

const PREFILL_KEYS = ["mcpName", "mcpType", "mcpCommand", "mcpUrl"];

export default function ExtensionsLayout() {
  const [searchParams, setSearchParams] = useSearchParams();
  const openExtension = useSetAtom(openExtensionIdAtom);
  const { installServer, restartServer } = useExtensionActions();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [addType, setAddType] = useState<McpServerType>("stdio");
  const [addCount, setAddCount] = useState(0);
  const installedRef = useRef(false);
  const { pluginPackage, choosePlugin, closePlugin } = usePluginInstaller();
  const importFile = useCallback(async () => {
    const path = await openFile({ filters: [{ name: "Extension file", extensions: ["mcpb"] }] });
    if (typeof path !== "string") return;
    setSearchParams(
      (previous) => {
        for (const key of PREFILL_KEYS) previous.delete(key);
        previous.set("mcpb", path);
        return previous;
      },
      { replace: true },
    );
  }, [setSearchParams]);
  const addCustom = useCallback(
    (choice: AddCustomChoice) => {
      if (choice === "import") {
        void importFile();
        return;
      }
      if (choice === "plugin-folder" || choice === "plugin-file") {
        void choosePlugin(choice === "plugin-folder");
        return;
      }
      setAddType(choice);
      setAddCount((count) => count + 1);
      setShowAddDialog(true);
    },
    [importFile, choosePlugin],
  );
  const back = useBack();

  const prefill = useMemo(() => {
    const name = searchParams.get("mcpName");
    const type = searchParams.get("mcpType");
    if (!name || (type !== "stdio" && type !== "http")) return null;
    return {
      name,
      type,
      command: searchParams.get("mcpCommand") ?? undefined,
      url: searchParams.get("mcpUrl") ?? undefined,
    } as const;
  }, [searchParams]);

  const clearPrefill = () =>
    setSearchParams(
      (previous) => {
        for (const key of PREFILL_KEYS) {
          previous.delete(key);
        }
        return previous;
      },
      { replace: true },
    );

  return (
    <main className="flex h-svh min-h-0 flex-col" role="main">
      <header className="bg-background z-10 flex items-center gap-3 border-b p-4">
        <Button variant="outline" size="sm" onClick={() => back()}>
          <IconArrowLeft data-icon="inline-start" />
          Back
        </Button>
        <h1 className="text-base font-semibold">Extensions</h1>
      </header>

      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col gap-4 p-4 md:p-6">
          <Outlet context={addCustom} />
        </div>
      </div>

      <AddServerDialog
        key={prefill ? `deeplink-${JSON.stringify(prefill)}` : `${addType}-${addCount}`}
        open={showAddDialog || Boolean(prefill)}
        type={prefill?.type ?? addType}
        onOpenChange={(open) => {
          setShowAddDialog(open);
          const installed = installedRef.current;
          installedRef.current = false;
          if (!open && prefill && !installed) clearPrefill();
        }}
        onAddServer={({ oauthClient, ...data }) => {
          const server = installServer(
            data.type === "stdio"
              ? { ...data, type: "stdio", command: data.command ?? "", env: data.env ?? {} }
              : { ...data, type: "http", url: data.url ?? "", headers: data.headers ?? {} },
          );
          if (oauthClient) {
            setMcpOAuthClient(server.id, oauthClient.clientId, oauthClient.clientSecret)
              .catch((error) => toast.error(`Couldn't save the OAuth app: ${String(error)}`))
              .finally(() => restartServer(server.id));
          }
          installedRef.current = true;
          if (prefill) clearPrefill();
          openExtension(server.id);
        }}
        initialValues={prefill}
      />

      <InstallFromLink />
      <InstallFromFile />
      <InstallPlugin pluginPackage={pluginPackage} onClose={closePlugin} />
      <ExtensionDetailsDialog />
      <PluginDetailsDialog />
    </main>
  );
}
