import { IconAlertTriangle, IconLogin, IconRefresh } from "@tabler/icons-react";
import { Fragment, type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";

import { SettingsRow } from "@/components/settings/setting-controls";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getToolDisplayName } from "@/lib/ai/tools/mcp";
import {
  getMcpOAuthClient,
  type McpOAuthClient,
  mcpCheckAuth,
  mcpLogin,
  setMcpOAuthClient,
} from "@/lib/ai/tools/mcp/oauth";
import type { McpServerToolInfo } from "@/lib/jotai/mcp-atoms";
import type { McpHttpServerConfig, McpServerConfig } from "@/lib/settings/types";
import { cn } from "@/lib/utils";

import { McpServerConfigForm, type McpServerConfigFormValues } from "../mcp-server-config-form";
import { getServerStatus, isOAuthAppIncomplete, type ServerStatus } from "../model";
import { useExtensionActions } from "../use-extension-actions";
import { OAuthAppFields } from "./oauth-app-fields";

function useBusy() {
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };
  return [busy, run] as const;
}

export function SignInButton({ server }: { server: McpHttpServerConfig }) {
  const [busy, run] = useBusy();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={() => run(() => mcpLogin(server.id, server.url, server.name))}
    >
      {busy ? <Spinner data-icon="inline-start" /> : <IconLogin data-icon="inline-start" />}
      Sign in
    </Button>
  );
}

function StatusNotice({
  server,
  status,
  onRetry,
}: {
  server: McpServerConfig;
  status: ServerStatus;
  onRetry: () => void;
}) {
  if (status.tone === "warn" && server.type === "http") {
    return (
      <Alert>
        <IconLogin />
        <AlertTitle>Sign in to finish setting up</AlertTitle>
        <AlertDescription>
          <p>This extension needs you to sign in to your account before AgentOne can use it.</p>
        </AlertDescription>
      </Alert>
    );
  }
  if (status.tone !== "error") return null;
  return (
    <Alert variant="destructive">
      <IconAlertTriangle />
      <AlertTitle>This extension couldn't connect</AlertTitle>
      <AlertDescription className="min-w-0">
        <p>
          Try again in a moment. If it keeps happening, the extension may need to be set up again.
        </p>
        <div className="flex flex-col items-start gap-3">
          <Button variant="outline" size="sm" className="text-foreground" onClick={onRetry}>
            <IconRefresh data-icon="inline-start" />
            Try again
          </Button>
          <Accordion type="single" collapsible className="max-w-full">
            <AccordionItem value="details">
              <AccordionTrigger className="text-muted-foreground hover:text-foreground flex-none items-center gap-1 py-0 text-xs font-normal hover:no-underline">
                Technical details
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground pt-1 pb-0 font-mono text-xs wrap-anywhere">
                {status.description}
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </AlertDescription>
    </Alert>
  );
}

function ToolApprovals({
  server,
  tools,
  onChange,
}: {
  server: McpServerConfig;
  tools: McpServerToolInfo[];
  onChange: (overrides: Record<string, boolean>) => void;
}) {
  return (
    <FieldGroup className="gap-1.5 px-1 py-2">
      {tools.map((tool, index) => {
        const displayName = getToolDisplayName(tool.name, tool.title);
        const override = server.toolApprovalOverrides?.[tool.name];
        const requiresApproval = override ?? server.requiresApproval;
        const id = `tool-approval-${server.id}-${tool.name}`;
        return (
          <Fragment key={tool.name}>
            {index > 0 ? <FieldSeparator className="shrink-0" /> : null}
            <Field orientation="horizontal">
              <FieldLabel htmlFor={id} className="min-w-0 font-normal">
                <span className="truncate">{displayName}</span>
              </FieldLabel>
              <span className="text-muted-foreground shrink-0 text-xs">
                {override === undefined ? "Default" : requiresApproval ? "Always ask" : "Never ask"}
              </span>
              <Switch
                id={id}
                checked={requiresApproval}
                aria-label={`Ask before using ${displayName}`}
                onCheckedChange={(checked) => {
                  const next = { ...server.toolApprovalOverrides };
                  if (checked === server.requiresApproval) delete next[tool.name];
                  else next[tool.name] = checked;
                  onChange(next);
                }}
              />
            </Field>
          </Fragment>
        );
      })}
    </FieldGroup>
  );
}

function getConnectionValues(server: McpServerConfig): McpServerConfigFormValues {
  return {
    type: server.type,
    name: server.name,
    command: server.type === "stdio" ? server.command : "",
    env: server.type === "stdio" ? server.env : {},
    url: server.type === "http" ? server.url : "",
    headers: server.type === "http" ? server.headers : {},
    timeoutSec: server.timeoutMs / 1000,
    requiresApproval: server.requiresApproval,
  };
}

function ConnectionSettings({
  server,
  notice,
  onSave,
  onOAuthClientSaved,
}: {
  server: McpServerConfig;
  notice: ReactNode;
  onSave: (updates: Partial<McpServerConfig>) => void;
  onOAuthClientSaved: () => void;
}) {
  const saved = getConnectionValues(server);
  const [draft, setDraft] = useState(saved);
  const [oauthClient, setOAuthClient] = useState<McpOAuthClient | null>(null);
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const values = { ...draft, requiresApproval: saved.requiresApproval };
  const connectionChanged = JSON.stringify(values) !== JSON.stringify(saved);
  const oauthChanged =
    clientId.trim() !== (oauthClient?.clientId ?? "") || clientSecret.trim() !== "";
  const hasChanges = connectionChanged || oauthChanged;
  const isValid =
    values.name.trim() !== "" &&
    Number.isFinite(values.timeoutSec) &&
    values.timeoutSec >= 0.1 &&
    (values.type === "stdio"
      ? values.command.trim() !== ""
      : values.url.trim() !== "" && !isOAuthAppIncomplete(clientId, clientSecret));

  useEffect(() => {
    if (server.type !== "http") return;
    let active = true;
    void getMcpOAuthClient(server.id)
      .then((client) => {
        if (!active) return;
        setOAuthClient(client);
        setClientId(client?.clientId ?? "");
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [server.id, server.type]);

  const save = async () => {
    if (!hasChanges || !isValid || busy) return;
    if (connectionChanged) {
      const name = values.name.trim();
      const command = values.command.trim();
      const url = values.url.trim();
      const shared = { name, timeoutMs: values.timeoutSec * 1000 };
      onSave(
        values.type === "stdio"
          ? { ...shared, command, env: values.env }
          : { ...shared, url, headers: values.headers },
      );
      setDraft({ ...values, name, command, url });
    }
    if (!oauthChanged) return;
    setBusy(true);
    try {
      const nextClientId = clientId.trim();
      await setMcpOAuthClient(server.id, nextClientId, clientSecret.trim() || undefined);
      const client = await getMcpOAuthClient(server.id);
      setOAuthClient(client);
      setClientId(client?.clientId ?? "");
      setClientSecret("");
      onOAuthClientSaved();
      toast.success(nextClientId ? "OAuth app saved. Sign in again." : "OAuth app removed");
    } catch (error) {
      toast.error(`Couldn't save the OAuth app: ${String(error)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className={cn(tabScroll, "flex flex-1 flex-col gap-4")}>
        {notice}
        <p className="text-muted-foreground text-sm">
          Connection details. Most people never need to change these.
        </p>
        <form
          id={`connection-${server.id}`}
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <McpServerConfigForm
            idPrefix={`settings-${server.id}`}
            values={values}
            onChange={(updates) => setDraft((current) => ({ ...current, ...updates }))}
            httpSupplement={
              <OAuthAppFields
                idPrefix={`settings-${server.id}`}
                clientId={clientId}
                onClientIdChange={setClientId}
                clientSecret={clientSecret}
                onClientSecretChange={setClientSecret}
                secretPlaceholder={
                  oauthClient?.hasSecret ? "Saved. Enter a new one to replace it." : ""
                }
                note="Changing it signs you out of this extension."
                defaultOpen={Boolean(oauthClient?.clientId)}
                key={oauthClient?.clientId ? "configured" : "empty"}
              />
            }
          />
        </form>
      </div>
      <DialogFooter className="flex-row justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={!hasChanges || busy}
          onClick={() => {
            setDraft(saved);
            setClientId(oauthClient?.clientId ?? "");
            setClientSecret("");
          }}
        >
          Discard
        </Button>
        <Button
          type="submit"
          form={`connection-${server.id}`}
          disabled={!hasChanges || !isValid || busy}
        >
          {busy ? <Spinner data-icon="inline-start" /> : null}
          Save
        </Button>
      </DialogFooter>
    </>
  );
}

const tabScroll = "-mx-4 min-h-0 overflow-y-auto px-4";

export function ExtensionSettings({
  server,
  overview,
  overviewFooter,
  actions,
}: {
  server: McpServerConfig;
  overview: ReactNode;
  overviewFooter?: ReactNode;
  actions: ReactNode;
}) {
  const { loadStates, authStates, updateServer, restartServer } = useExtensionActions();
  const loadState = loadStates[server.id];
  const authState = authStates[server.id];
  const status = getServerStatus(loadState, authState, server.enabled);
  const tools = status.tone === "ok" ? (loadState?.tools ?? []) : [];
  const url = server.type === "http" ? server.url : undefined;

  useEffect(() => {
    if (url && server.enabled && authState === undefined) void mcpCheckAuth(server.id, url);
  }, [server.id, url, server.enabled, authState]);

  const notice = server.enabled ? (
    <StatusNotice server={server} status={status} onRetry={() => restartServer(server.id)} />
  ) : null;

  return (
    <Tabs defaultValue="overview" className="min-h-0 flex-1 gap-4">
      <div className="flex items-center gap-2 border-b">
        <TabsList variant="line" className="flex-1 justify-start">
          <TabsTrigger value="overview" className="flex-none px-2">
            Overview
          </TabsTrigger>
          <TabsTrigger value="tools" className="flex-none px-2">
            {status.tone === "ok" ? `Tools (${tools.length})` : "Tools"}
          </TabsTrigger>
          <TabsTrigger value="advanced" className="flex-none px-2">
            Advanced
          </TabsTrigger>
        </TabsList>
        {actions}
      </div>

      <TabsContent value="overview" className="flex min-h-0 flex-col gap-4">
        <div className={cn(tabScroll, "flex flex-1 flex-col gap-4")}>
          {notice}
          {overview}
        </div>
        {overviewFooter}
      </TabsContent>

      <TabsContent value="tools" className={cn(tabScroll, "flex flex-col gap-4")}>
        {notice}
        <SettingsRow
          layout="row"
          htmlFor={`approval-${server.id}`}
          label="Ask before using tools"
          description="AgentOne checks with you first each time, except in Auto mode."
        >
          <Switch
            id={`approval-${server.id}`}
            checked={server.requiresApproval}
            onCheckedChange={(requiresApproval) => updateServer(server.id, { requiresApproval })}
          />
        </SettingsRow>
        <Separator />
        {tools.length ? (
          <div className="flex flex-col gap-1">
            <p className="text-muted-foreground text-sm">Or choose for each tool:</p>
            <ToolApprovals
              server={server}
              tools={tools}
              onChange={(toolApprovalOverrides) =>
                updateServer(server.id, { toolApprovalOverrides })
              }
            />
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">
            {status.tone === "ok"
              ? "This extension doesn't have any tools right now."
              : status.tone === "off"
                ? "Turn this extension on in the Overview tab to see its tools."
                : "Tools will show up here once this extension is connected."}
          </p>
        )}
      </TabsContent>

      <TabsContent value="advanced" className="flex min-h-0 flex-col gap-4">
        <ConnectionSettings
          server={server}
          notice={notice}
          onSave={(updates) => updateServer(server.id, updates)}
          onOAuthClientSaved={() => restartServer(server.id)}
        />
      </TabsContent>
    </Tabs>
  );
}
