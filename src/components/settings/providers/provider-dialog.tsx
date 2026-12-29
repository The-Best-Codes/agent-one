import { IconExternalLink, IconTrash } from "@tabler/icons-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useAtomValue, useSetAtom } from "jotai";
import { useState } from "react";

import { HttpHeadersEditor } from "@/components/common/key-value-editor";
import { ProviderLogo } from "@/components/common/provider-logo";
import { SecretInput } from "@/components/common/secret-input";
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
  Field,
  FieldContent,
  FieldDescription,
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
import type { ProviderGuide } from "@/lib/ai/providers/provider-info";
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

function ProviderApiFields({
  state,
  isSetup,
  setupApiKey,
  onSetupApiKeyChange,
}: {
  state: ProviderState;
  isSetup: boolean;
  setupApiKey: string;
  onSetupApiKeyChange: (apiKey: string) => void;
}) {
  const apiKey = useAtomValue(getProviderApiKeyAtom(state));
  const updateProvider = useSetAtom(updateProviderAtom);
  const setApiKey = useSetAtom(setProviderApiKeyAtom);
  const fieldId = `${state.kind}-${state.id}`;

  return (
    <FieldGroup>
      {state.baseUrl !== undefined ? (
        <Field>
          <FieldLabel htmlFor={`base-url-${fieldId}`}>Base URL</FieldLabel>
          <Input
            id={`base-url-${fieldId}`}
            value={state.baseUrl}
            onChange={(event) => updateProvider(state, { baseUrl: event.target.value })}
            placeholder="e.g. http://127.0.0.1:11434/v1"
          />
        </Field>
      ) : null}

      {state.kind === "custom" ? (
        <ApiTypeField
          id={`api-type-${fieldId}`}
          value={state.apiType}
          onChange={(apiType) => updateProvider(state, { apiType })}
        />
      ) : null}

      <Field>
        <FieldLabel htmlFor={`api-key-${fieldId}`}>API Key</FieldLabel>
        {isSetup ? (
          <SecretInput
            id={`api-key-${fieldId}`}
            value={setupApiKey || apiKey}
            onChange={onSetupApiKeyChange}
            placeholder={`Enter your ${state.name} API key`}
          />
        ) : (
          <SecretInput
            id={`api-key-${fieldId}`}
            value={apiKey}
            onChange={(nextApiKey) => void setApiKey(state, nextApiKey)}
            placeholder={`Enter your ${state.name} API key`}
            showSaveCancel
          />
        )}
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

function ProviderSettingsFields({ state }: { state: ProviderState }) {
  const updateProvider = useSetAtom(updateProviderAtom);
  const fieldId = `${state.kind}-${state.id}`;

  return (
    <FieldGroup>
      {state.kind === "custom" ? (
        <Field>
          <FieldLabel htmlFor={`name-${fieldId}`}>Name</FieldLabel>
          <Input
            id={`name-${fieldId}`}
            value={state.name}
            onChange={(event) => updateProvider(state, { name: event.target.value })}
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
          onCheckedChange={(discoverModelsOnStartup) =>
            updateProvider(state, { discoverModelsOnStartup })
          }
        />
      ) : null}

      <HttpHeadersEditor
        id={fieldId}
        headers={state.headers}
        onChange={(headers) => updateProvider(state, { headers })}
      />
    </FieldGroup>
  );
}

function ProviderDialogBody({
  provider,
  mode,
  onOpenChange,
  onDelete,
}: Omit<ProviderDialogProps, "open">) {
  const state = useAtomValue(getProviderStateAtom(provider));
  const apiKey = useAtomValue(getProviderApiKeyAtom(provider));
  const updateProvider = useSetAtom(updateProviderAtom);
  const updateProviderModels = useSetAtom(updateProviderModelsAtom);
  const setApiKey = useSetAtom(setProviderApiKeyAtom);
  const [setupApiKey, setSetupApiKey] = useState("");
  const [step, setStep] = useState<"guide" | "configure">(
    mode === "setup" && state?.guide ? "guide" : "configure",
  );

  if (!state) {
    return null;
  }

  const isSetup = mode === "setup";
  const link = state.guide?.link;

  const handleTurnOn = async () => {
    const trimmedApiKey = setupApiKey.trim();
    if (trimmedApiKey) {
      await setApiKey(state, trimmedApiKey);
    }

    updateProvider(state, { setUp: true, enabled: true });
    onOpenChange(false);

    if (state.discoverModelsOnStartup) {
      discoverProviderModels(state).catch((error: unknown) => {
        logger.warn(`Failed to find models for ${state.name}`, error);
      });
    }
  };

  const header = (
    <DialogHeader className="flex-row items-center gap-3">
      <ProviderLogo id={state.id} title={state.name} size="lg" />
      <div className="flex min-w-0 flex-col gap-1">
        <DialogTitle>{isSetup ? `Set up ${state.name}` : state.name}</DialogTitle>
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
            <ProviderApiFields
              state={state}
              isSetup={isSetup}
              setupApiKey={setupApiKey}
              onSetupApiKeyChange={setSetupApiKey}
            />
          </TabsContent>
          <TabsContent value="models">
            <ProviderModelList
              models={state.models}
              builtInModels={state.builtInModels}
              providerId={state.id}
              baseUrl={state.modelListUrl}
              apiKey={setupApiKey.trim() || apiKey}
              headers={state.headers}
              autoFetchOnMount={state.kind === "self-hosted"}
              emptyDescription={
                state.kind === "built-in"
                  ? "Download the model list or add a model yourself."
                  : `Find models from ${state.name} or add one yourself.`
              }
              onChange={(updateModels) => updateProviderModels(state, updateModels)}
            />
          </TabsContent>
          <TabsContent value="settings">
            <ProviderSettingsFields state={state} />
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
          <Button onClick={() => void handleTurnOn()}>Turn on {state.name}</Button>
        </DialogFooter>
      ) : onDelete ? (
        <DialogFooter showCloseButton>
          <Button variant="destructive" className="sm:mr-auto" onClick={onDelete}>
            <IconTrash data-icon="inline-start" />
            Delete Provider
          </Button>
        </DialogFooter>
      ) : (
        <DialogFooter showCloseButton />
      )}
    </>
  );
}

export function ProviderDialog({ open, onOpenChange, ...props }: ProviderDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <ProviderDialogBody {...props} onOpenChange={onOpenChange} />
      </DialogContent>
    </Dialog>
  );
}
