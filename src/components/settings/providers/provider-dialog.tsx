import { IconExternalLink, IconTrash } from "@tabler/icons-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useAtomValue, useSetAtom } from "jotai";
import { useMemo, useState } from "react";

import { DraftDialog } from "@/components/common/draft-dialog";
import { HttpHeadersEditor } from "@/components/common/key-value-editor";
import { ProviderLogo } from "@/components/common/provider-logo";
import { SecretInput } from "@/components/common/secret-input";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useReportChanges } from "@/hooks/use-report-changes";
import type { ProviderGuide } from "@/lib/ai/providers/provider-info";
import type { ProviderModelMetadata, UpdateModels } from "@/lib/ai/providers/provider-models";
import type { CustomProviderApiType } from "@/lib/jotai/custom-provider-atoms";
import {
  discoverProviderModels,
  getProviderApiKeyAtom,
  getProviderStateAtom,
  setProviderApiKeyAtom,
  updateProviderAtom,
  updateProviderModelsAtom,
  type ProviderKind,
  type ProviderRef,
  type ProviderState,
  type ProviderUpdates,
} from "@/lib/jotai/providers-atoms";
import { getLogger } from "@/lib/logger";

import { ProviderModelList } from "./provider-model-list";

const logger = getLogger(import.meta.url);

const PROVIDER_KIND_DESCRIPTIONS: Record<ProviderKind, string> = {
  "built-in": "Built-in provider",
  "self-hosted": "Runs on your device or your own network",
  custom: "Custom OpenAI-compatible provider",
};

interface ProviderDialogProps {
  provider: ProviderRef;
  mode: "setup" | "edit";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete?: () => void;
}

interface SwitchFieldProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

export function SwitchField({
  id,
  label,
  description,
  checked,
  onCheckedChange,
}: SwitchFieldProps) {
  return (
    <Field orientation="horizontal" className="has-[>[data-slot=field-content]]:items-center">
      <FieldContent>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <FieldDescription>{description}</FieldDescription>
      </FieldContent>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </Field>
  );
}

export function ApiTypeField({
  id,
  value = "chat-completions",
  onChange,
}: {
  id: string;
  value?: CustomProviderApiType;
  onChange: (apiType: CustomProviderApiType) => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>API Type</FieldLabel>
      <Select value={value} onValueChange={(apiType) => onChange(apiType as CustomProviderApiType)}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="chat-completions">Chat Completions</SelectItem>
            <SelectItem value="responses">Responses</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
      <FieldDescription>
        Most providers use Chat Completions. Some newer OpenAI models need Responses to use tools.
      </FieldDescription>
    </Field>
  );
}

function ProviderGuideSteps({ guide }: { guide: ProviderGuide }) {
  return (
    <ItemGroup>
      {guide.steps.map((step) => (
        <Item key={step.text} variant="outline" size="sm">
          <ItemMedia variant="icon">
            <step.icon />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>{step.text}</ItemTitle>
          </ItemContent>
        </Item>
      ))}
    </ItemGroup>
  );
}

type ProviderDraft = Omit<ProviderUpdates, "enabled" | "setUp" | "models"> & { apiKey?: string };

interface ProviderFieldsProps {
  state: ProviderState;
  onChange: (updates: ProviderDraft) => void;
}

function getChangedFields(draft: ProviderDraft, saved: ProviderDraft): ProviderDraft {
  return Object.fromEntries(
    Object.entries(draft).filter(
      ([key, value]) => JSON.stringify(value) !== JSON.stringify(saved[key as keyof ProviderDraft]),
    ),
  );
}

function applyModelEdits(models: ProviderModelMetadata[], edits: UpdateModels[]) {
  return edits.reduce((current, edit) => edit(current), models);
}

function ProviderApiFields({ state, apiKey, onChange }: ProviderFieldsProps & { apiKey: string }) {
  const fieldId = `${state.kind}-${state.id}`;
  const isBaseUrlMissing = state.baseUrl?.trim() === "";

  return (
    <FieldGroup>
      {state.baseUrl !== undefined ? (
        <Field data-invalid={isBaseUrlMissing || undefined}>
          <FieldLabel htmlFor={`base-url-${fieldId}`}>Base URL</FieldLabel>
          <Input
            id={`base-url-${fieldId}`}
            value={state.baseUrl}
            onChange={(event) => onChange({ baseUrl: event.target.value })}
            placeholder="e.g. http://127.0.0.1:11434/v1"
            aria-invalid={isBaseUrlMissing}
          />
          {isBaseUrlMissing ? <FieldError>Enter a Base URL.</FieldError> : null}
        </Field>
      ) : null}

      {state.kind === "custom" ? (
        <ApiTypeField
          id={`api-type-${fieldId}`}
          value={state.apiType}
          onChange={(apiType) => onChange({ apiType })}
        />
      ) : null}

      <Field>
        <FieldLabel htmlFor={`api-key-${fieldId}`}>API Key</FieldLabel>
        <SecretInput
          id={`api-key-${fieldId}`}
          value={apiKey}
          onChange={(nextApiKey) => onChange({ apiKey: nextApiKey })}
          placeholder={`Enter your ${state.name} API key`}
        />
        {state.hasEnvKey ? (
          <FieldDescription>
            Using the key from an environment variable. Enter one here to override it.
          </FieldDescription>
        ) : state.kind !== "built-in" ? (
          <FieldDescription>Leave this empty if the provider does not need one.</FieldDescription>
        ) : null}
      </Field>
    </FieldGroup>
  );
}

function ProviderSettingsFields({
  state,
  onChange,
  onHeadersValidityChange,
}: ProviderFieldsProps & { onHeadersValidityChange: (isValid: boolean) => void }) {
  const fieldId = `${state.kind}-${state.id}`;

  return (
    <FieldGroup>
      {state.kind === "custom" ? (
        <Field>
          <FieldLabel htmlFor={`name-${fieldId}`}>Name</FieldLabel>
          <Input
            id={`name-${fieldId}`}
            value={state.name}
            onChange={(event) => onChange({ name: event.target.value })}
            placeholder="Provider name"
          />
        </Field>
      ) : null}

      {state.modelListUrl ? (
        <SwitchField
          id={`discover-${fieldId}`}
          label="Find new models automatically"
          description={`Check ${state.name} for new models when AgentOne opens and every few hours after.`}
          checked={state.discoverModelsOnStartup}
          onCheckedChange={(discoverModelsOnStartup) => onChange({ discoverModelsOnStartup })}
        />
      ) : null}

      <HttpHeadersEditor
        id={fieldId}
        headers={state.headers}
        onChange={(headers) => onChange({ headers })}
        onValidityChange={onHeadersValidityChange}
      />
    </FieldGroup>
  );
}

function ProviderDialogBody({
  provider,
  mode,
  onOpenChange,
  onDelete,
  setHasChanges,
}: Omit<ProviderDialogProps, "open"> & { setHasChanges: (hasChanges: boolean) => void }) {
  const savedState = useAtomValue(getProviderStateAtom(provider));
  const savedApiKey = useAtomValue(getProviderApiKeyAtom(provider));
  const updateProvider = useSetAtom(updateProviderAtom);
  const updateProviderModels = useSetAtom(updateProviderModelsAtom);
  const setApiKey = useSetAtom(setProviderApiKeyAtom);
  const [draft, setDraft] = useState<ProviderDraft>({});
  const [modelEdits, setModelEdits] = useState<UpdateModels[]>([]);
  const [headersValid, setHeadersValid] = useState(true);
  const [step, setStep] = useState<"guide" | "configure">(
    mode === "setup" && savedState?.guide ? "guide" : "configure",
  );

  const savedModels = savedState?.models;
  const models = useMemo(
    () => applyModelEdits(savedModels ?? [], modelEdits),
    [modelEdits, savedModels],
  );

  const changes = savedState ? getChangedFields(draft, { ...savedState, apiKey: savedApiKey }) : {};
  const hasModelChanges =
    modelEdits.length > 0 && JSON.stringify(models) !== JSON.stringify(savedModels);
  const hasChanges = Object.keys(changes).length > 0 || hasModelChanges || !headersValid;
  useReportChanges(hasChanges, setHasChanges);

  if (!savedState) {
    return null;
  }

  const { apiKey = savedApiKey, ...draftState } = draft;
  const baseUrl = draftState.baseUrl ?? savedState.baseUrl;
  const state: ProviderState = {
    ...savedState,
    ...draftState,
    models,
    modelListUrl: baseUrl === undefined ? savedState.modelListUrl : baseUrl.trim() || undefined,
  };
  const isSetup = mode === "setup";
  const isValid = headersValid && baseUrl?.trim() !== "";
  const link = state.guide?.link;

  const updateDraft = (updates: ProviderDraft) =>
    setDraft((current) => ({ ...current, ...updates }));

  const addModelEdit = (updateModels: UpdateModels) =>
    setModelEdits((current) => [...current, updateModels]);

  const handleAutoFetch = (updateModels: UpdateModels) => {
    const connectionChanged = "baseUrl" in changes || "apiKey" in changes || "headers" in changes;
    if (connectionChanged) {
      addModelEdit(updateModels);
    } else {
      updateProviderModels(provider, updateModels);
    }
  };

  const saveChanges = async (extraUpdates?: ProviderUpdates) => {
    const { apiKey: nextApiKey, ...updates } = changes;
    if (nextApiKey !== undefined) {
      await setApiKey(provider, nextApiKey.trim());
    }

    if (hasModelChanges) {
      updateProviderModels(provider, (current) => applyModelEdits(current, modelEdits));
    }
    updateProvider(provider, {
      ...updates,
      ...(updates.baseUrl === undefined ? {} : { baseUrl: updates.baseUrl.trim() }),
      ...extraUpdates,
    });
    onOpenChange(false);
  };

  const handleTurnOn = async () => {
    await saveChanges({ setUp: true, enabled: true });

    if (state.discoverModelsOnStartup) {
      discoverProviderModels(provider).catch((error: unknown) => {
        logger.warn(`Failed to find models for ${state.name}`, error);
      });
    }
  };

  const header = (
    <DialogHeader className="flex-row items-center gap-3">
      <ProviderLogo id={state.id} title={state.name} size="lg" />
      <div className="flex min-w-0 flex-col gap-1">
        <DialogTitle>{isSetup ? `Set up ${savedState.name}` : savedState.name}</DialogTitle>
        <DialogDescription>{PROVIDER_KIND_DESCRIPTIONS[state.kind]}</DialogDescription>
      </div>
    </DialogHeader>
  );

  if (step === "guide" && state.guide) {
    return (
      <>
        {header}
        <ProviderGuideSteps guide={state.guide} />
        <DialogFooter>
          {link ? (
            <Button variant="outline" className="sm:mr-auto" onClick={() => void openUrl(link.url)}>
              {link.label}
              <IconExternalLink data-icon="inline-end" />
            </Button>
          ) : null}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => setStep("configure")}>Continue</Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      {header}

      <Tabs defaultValue="api" className="min-h-0">
        <TabsList variant="line">
          <TabsTrigger value="api">API</TabsTrigger>
          <TabsTrigger value="models">Models</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>
        <div className="-mx-4 max-h-[60vh] overflow-y-auto px-4 pt-2 pb-1">
          <TabsContent value="api">
            <ProviderApiFields state={state} apiKey={apiKey} onChange={updateDraft} />
          </TabsContent>
          <TabsContent value="models">
            <ProviderModelList
              models={state.models}
              builtInModels={state.builtInModels}
              providerId={state.id}
              baseUrl={state.modelListUrl}
              apiKey={apiKey.trim()}
              headers={state.headers}
              autoFetchOnMount={state.kind === "self-hosted"}
              emptyDescription={
                state.kind === "built-in"
                  ? "Download the model list or add a model yourself."
                  : `Find models from ${state.name} or add one yourself.`
              }
              onChange={addModelEdit}
              onAutoFetch={handleAutoFetch}
            />
          </TabsContent>
          <TabsContent value="settings" forceMount className="data-[state=inactive]:hidden">
            <ProviderSettingsFields
              state={state}
              onChange={updateDraft}
              onHeadersValidityChange={setHeadersValid}
            />
          </TabsContent>
        </div>
      </Tabs>

      {isSetup ? (
        <DialogFooter>
          {state.guide ? (
            <Button variant="outline" onClick={() => setStep("guide")}>
              Back
            </Button>
          ) : (
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          )}
          <Button onClick={() => void handleTurnOn()} disabled={!isValid}>
            Turn on {state.name}
          </Button>
        </DialogFooter>
      ) : (
        <DialogFooter>
          {onDelete ? (
            <Button variant="destructive" className="sm:mr-auto" onClick={onDelete}>
              <IconTrash data-icon="inline-start" />
              Delete Provider
            </Button>
          ) : null}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => void saveChanges()} disabled={!hasChanges || !isValid}>
            Save
          </Button>
        </DialogFooter>
      )}
    </>
  );
}

export function ProviderDialog({ open, onOpenChange, ...props }: ProviderDialogProps) {
  return (
    <DraftDialog open={open} onOpenChange={onOpenChange} className="sm:max-w-2xl">
      {(setHasChanges) => (
        <ProviderDialogBody {...props} onOpenChange={onOpenChange} setHasChanges={setHasChanges} />
      )}
    </DraftDialog>
  );
}
