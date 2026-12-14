import { IconArrowLeft } from "@tabler/icons-react";
import { open as openFile } from "@tauri-apps/plugin-dialog";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useBack } from "@/hooks/use-back";
import { setMcpOAuthClient } from "@/lib/ai/tools/mcp/oauth";
import { type McpServerType } from "@/lib/settings/types";

import { AddServerDialog } from "./add-server-dialog";
import { InstallFromFile } from "./install-from-file";
import { InstallFromLink } from "./install-from-link";
import { type AddCustomChoice, getExtensionPath } from "./model";
import { useExtensionActions } from "./use-extension-actions";

const PREFILL_KEYS = ["mcpName", "mcpType", "mcpCommand", "mcpUrl"];

export default function ExtensionsLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { installServer, restartServer } = useExtensionActions();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [addType, setAddType] = useState<McpServerType>("stdio");
  const [addCount, setAddCount] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const installedRef = useRef(false);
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
      setAddType(choice);
      setAddCount((count) => count + 1);
      setShowAddDialog(true);
    },
    [importFile],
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

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <main className="flex h-svh min-h-0 flex-col" role="main">
      <header className="bg-background z-10 flex items-center gap-3 border-b p-4">
        <Button variant="outline" size="sm" onClick={() => back()}>
          <IconArrowLeft data-icon="inline-start" />
          Back
        </Button>
        <h1 className="text-base font-semibold">Extensions</h1>
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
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
          const inPlace = Boolean(prefill && location.state?.inPlace);
          if (inPlace) clearPrefill();
          void navigate(getExtensionPath(server.id), { replace: Boolean(prefill) && !inPlace });
        }}
        initialValues={prefill}
      />

      <InstallFromLink />
      <InstallFromFile />
    </main>
  );
}
