import { IconArrowRight, IconPlus } from "@tabler/icons-react";
import { useState } from "react";

import { HttpHeadersEditor } from "@/components/common/key-value-editor";
import { SecretInput } from "@/components/common/secret-input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ProviderModelMetadata } from "@/lib/ai/providers/provider-models";
import type {
  CustomProviderApiType,
  NewCustomProviderData,
} from "@/lib/jotai/custom-provider-atoms";

import { ApiTypeField, SwitchField } from "./provider-dialog";
import { ProviderModelList } from "./provider-model-list";

interface AddOpenAICompatibleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (data: NewCustomProviderData, apiKey: string) => void;
}

interface DeleteProviderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  providerName: string;
  onConfirm: () => void;
}

interface ProviderDraftState {
  name: string;
  baseUrl: string;
  apiType: CustomProviderApiType;
  apiKey: string;
  headers: Record<string, string>;
  models: ProviderModelMetadata[];
  discoverModelsOnStartup: boolean;
}

const EMPTY_PROVIDER_DRAFT: ProviderDraftState = {
  name: "",
  baseUrl: "",
  apiType: "chat-completions",
  apiKey: "",
  headers: {},
  models: [],
  discoverModelsOnStartup: true,
};

function getDefaultProviderName(baseUrl: string) {
  try {
    return new URL(baseUrl.trim()).hostname || "Custom provider";
  } catch {
    return "Custom provider";
  }
}

function AddOpenAICompatibleDialog({ open, onOpenChange, onAdd }: AddOpenAICompatibleDialogProps) {
  const [draft, setDraft] = useState<ProviderDraftState>(EMPTY_PROVIDER_DRAFT);
  const [headersValid, setHeadersValid] = useState(true);
  const [tab, setTab] = useState("api");

  const defaultName = getDefaultProviderName(draft.baseUrl);
  const hasDetails = draft.baseUrl.trim() !== "";
  const hasModels = draft.models.length > 0;

  const canAdd = hasDetails && hasModels && headersValid;

  const resetForm = () => {
    setDraft(EMPTY_PROVIDER_DRAFT);
    setHeadersValid(true);
    setTab("api");
  };

  const handleAdd = () => {
    if (!canAdd) {
      return;
    }

    onAdd(
      {
        name: draft.name.trim() || defaultName,
        baseUrl: draft.baseUrl.trim(),
        apiType: draft.apiType,
        headers: draft.headers,
        models: draft.models,
        discoverModelsOnStartup: draft.discoverModelsOnStartup,
      },
      draft.apiKey.trim(),
    );

    resetForm();
    onOpenChange(false);
  };

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      resetForm();
    }

    onOpenChange(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add OpenAI Compatible Provider</DialogTitle>
          <DialogDescription className="sr-only">
            Add a custom provider that uses the OpenAI API format.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab} className="min-h-0">
          <TabsList variant="line">
            <TabsTrigger value="api">API</TabsTrigger>
            <TabsTrigger value="models">Models</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>
          <div className="-mx-4 max-h-[60vh] overflow-y-auto px-4 pt-2 pb-1">
            <TabsContent value="api">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="provider-base-url">Base URL</FieldLabel>
                  <Input
                    id="provider-base-url"
                    placeholder="e.g., http://localhost:1234/v1"
                    value={draft.baseUrl}
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, baseUrl: event.target.value }))
                    }
                  />
                </Field>

                <ApiTypeField
                  id="provider-api-type"
                  value={draft.apiType}
                  onChange={(apiType) => setDraft((current) => ({ ...current, apiType }))}
                />

                <Field>
                  <FieldLabel htmlFor="provider-api-key">API Key</FieldLabel>
                  <SecretInput
                    id="provider-api-key"
                    value={draft.apiKey}
                    onChange={(apiKey) => setDraft((current) => ({ ...current, apiKey }))}
                    placeholder="Enter API key if required"
                  />
                  <FieldDescription>
                    Leave this empty if the provider does not need one.
                  </FieldDescription>
                </Field>
              </FieldGroup>
            </TabsContent>
            <TabsContent value="models">
              <ProviderModelList
                models={draft.models}
                baseUrl={draft.baseUrl.trim() || undefined}
                apiKey={draft.apiKey.trim()}
                headers={draft.headers}
                autoFetchOnMount={!hasModels}
                emptyDescription="Find the provider's models or add one yourself."
                onChange={(updateModels) =>
                  setDraft((current) => ({ ...current, models: updateModels(current.models) }))
                }
              />
            </TabsContent>
            <TabsContent value="settings" forceMount className="data-[state=inactive]:hidden">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="provider-name">Name</FieldLabel>
                  <Input
                    id="provider-name"
                    placeholder={defaultName}
                    value={draft.name}
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, name: event.target.value }))
                    }
                  />
                </Field>

                <SwitchField
                  id="provider-discover-models"
                  label="Find new models automatically"
                  description="Check this provider for new models when AgentOne opens and every few hours after."
                  checked={draft.discoverModelsOnStartup}
                  onCheckedChange={(discoverModelsOnStartup) =>
                    setDraft((current) => ({ ...current, discoverModelsOnStartup }))
                  }
                />

                <HttpHeadersEditor
                  id="new-provider"
                  headers={draft.headers}
                  onChange={(headers) => setDraft((current) => ({ ...current, headers }))}
                  onValidityChange={setHeadersValid}
                />
              </FieldGroup>
            </TabsContent>
          </div>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          {hasModels || tab === "models" ? (
            <Button onClick={handleAdd} disabled={!canAdd}>
              Add Provider
            </Button>
          ) : (
            <Button onClick={() => setTab("models")} disabled={!hasDetails}>
              Add Models
              <IconArrowRight data-icon="inline-end" />
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface AddProviderButtonProps {
  onAddProvider: (data: NewCustomProviderData, apiKey: string) => void;
}

export function AddProviderButton({ onAddProvider }: AddProviderButtonProps) {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <>
      <Button variant="outline" aria-label="Add Provider" onClick={() => setDialogOpen(true)}>
        <IconPlus data-icon="inline-start" />
        <span className="sm:hidden">Add</span>
        <span className="hidden sm:inline">Add Provider</span>
      </Button>

      <AddOpenAICompatibleDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onAdd={onAddProvider}
      />
    </>
  );
}

export function DeleteProviderDialog({
  open,
  onOpenChange,
  providerName,
  onConfirm,
}: DeleteProviderDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {providerName}?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes the provider and its models, and cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
