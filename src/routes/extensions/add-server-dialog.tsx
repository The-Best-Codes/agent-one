import { IconAlertTriangle } from "@tabler/icons-react";
import { useMemo, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { type McpServerType } from "@/lib/settings/types";

import { OAuthAppFields } from "./components/oauth-app-fields";
import { McpServerConfigForm, type McpServerConfigFormValues } from "./mcp-server-config-form";
import { isOAuthAppIncomplete } from "./model";

// TODO: Warn you when it looks like you're installing a custom MCP server that you already have installed

interface AddServerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: McpServerType;
  onAddServer: (serverData: {
    type: McpServerType;
    name: string;
    command?: string;
    env?: Record<string, string>;
    url?: string;
    headers?: Record<string, string>;
    timeoutSec: number;
    requiresApproval: boolean;
    oauthClient?: { clientId: string; clientSecret?: string };
  }) => void;
  initialValues?: {
    name: string;
    command?: string;
    url?: string;
  } | null;
}

export function AddServerDialog({
  open,
  onOpenChange,
  type,
  onAddServer,
  initialValues,
}: AddServerDialogProps) {
  const [formValues, setFormValues] = useState<McpServerConfigFormValues>({
    type,
    name: initialValues?.name ?? "",
    command: initialValues?.command ?? "",
    env: {},
    url: initialValues?.url ?? "",
    headers: {},
    timeoutSec: 30,
    requiresApproval: true,
  });
  const [isFromDeepLink, setIsFromDeepLink] = useState(!!initialValues);
  const [trusted, setTrusted] = useState(false);
  const [oauthClientId, setOAuthClientId] = useState("");
  const [oauthClientSecret, setOAuthClientSecret] = useState("");

  const isAddFormValid = useMemo(() => {
    if (!formValues.name.trim()) {
      return false;
    }

    if (!Number.isFinite(formValues.timeoutSec) || formValues.timeoutSec < 0.1) {
      return false;
    }

    if (formValues.type === "http" && isOAuthAppIncomplete(oauthClientId, oauthClientSecret)) {
      return false;
    }

    if (isFromDeepLink && !trusted) {
      return false;
    }

    return formValues.type === "stdio"
      ? formValues.command.trim() !== ""
      : formValues.url.trim() !== "";
  }, [formValues, isFromDeepLink, trusted, oauthClientId, oauthClientSecret]);

  const resetAddForm = () => {
    setFormValues({
      type,
      name: "",
      command: "",
      env: {},
      url: "",
      headers: {},
      timeoutSec: 30,
      requiresApproval: true,
    });
    setIsFromDeepLink(false);
    setTrusted(false);
    setOAuthClientId("");
    setOAuthClientSecret("");
  };

  const handleAddServer = () => {
    if (!isAddFormValid) return;

    onAddServer({
      type: formValues.type,
      name: formValues.name.trim(),
      command: formValues.type === "stdio" ? formValues.command.trim() : undefined,
      env: formValues.type === "stdio" ? formValues.env : undefined,
      url: formValues.type === "http" ? formValues.url.trim() : undefined,
      headers: formValues.type === "http" ? formValues.headers : undefined,
      timeoutSec: formValues.timeoutSec,
      requiresApproval: formValues.requiresApproval,
      oauthClient:
        formValues.type === "http" && oauthClientId.trim()
          ? {
              clientId: oauthClientId.trim(),
              clientSecret: oauthClientSecret.trim() || undefined,
            }
          : undefined,
    });

    resetAddForm();
    onOpenChange(false);
  };

  const handleCancelAdd = () => {
    resetAddForm();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {type === "stdio" ? "Add STDIO Extension" : "Add HTTP Extension"}
          </DialogTitle>
          <DialogDescription>
            {type === "stdio"
              ? "Add a custom extension that runs a local MCP server on your device."
              : "Add a custom extension that connects to a remote MCP server."}
          </DialogDescription>
        </DialogHeader>

        <div className="-mx-4 flex max-h-[60vh] flex-col gap-4 overflow-y-auto px-4">
          {isFromDeepLink ? (
            <Alert variant="destructive">
              <IconAlertTriangle />
              <AlertTitle>A link filled in these details</AlertTitle>
              <AlertDescription>
                {formValues.type === "stdio"
                  ? "This extension isn't from the AgentOne extensions page. It can run any program and read or change any file on your device. If you didn't expect this or don't trust where the link came from, cancel."
                  : "This extension isn't from the AgentOne extensions page. It can see what your agent sends it. If you didn't expect this or don't trust where the link came from, cancel."}
              </AlertDescription>
            </Alert>
          ) : null}
          <McpServerConfigForm
            idPrefix="new-server-dialog"
            className="py-1"
            values={formValues}
            onChange={(updates) => setFormValues((current) => ({ ...current, ...updates }))}
            namePlaceholder="e.g., Everything Server"
            showStdioWarning={!isFromDeepLink}
            showApprovalControls
            httpSupplement={
              <OAuthAppFields
                idPrefix="new-server-dialog"
                clientId={oauthClientId}
                onClientIdChange={setOAuthClientId}
                clientSecret={oauthClientSecret}
                onClientSecretChange={setOAuthClientSecret}
              />
            }
          />
        </div>

        {isFromDeepLink ? (
          <Field orientation="horizontal">
            <Checkbox
              id="new-server-dialog-trust"
              checked={trusted}
              onCheckedChange={(checked) => setTrusted(checked === true)}
            />
            <FieldLabel htmlFor="new-server-dialog-trust">
              I trust the developer of this extension
            </FieldLabel>
          </Field>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={handleCancelAdd}>
            Cancel
          </Button>
          <Button onClick={handleAddServer} disabled={!isAddFormValid}>
            Add Extension
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
