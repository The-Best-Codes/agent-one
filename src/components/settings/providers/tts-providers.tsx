import {
  IconAdjustmentsHorizontal,
  IconAlertTriangle,
  IconRestore,
  IconSettings,
  IconVolume,
} from "@tabler/icons-react";
import { atom, useAtomValue, useSetAtom } from "jotai";
import { useEffect, useMemo, useState } from "react";

import { ProviderLogo } from "@/components/common/provider-logo";
import { SecretInput } from "@/components/common/secret-input";
import { NumberInput } from "@/components/settings/setting-controls";
import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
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
import { Textarea } from "@/components/ui/textarea";
import {
  DEFAULT_TTS_SPLIT_SETTINGS,
  isSystemTtsAvailable,
  normalizeTtsSettings,
  SYSTEM_TTS_OPTION,
  SYSTEM_TTS_PITCH,
  SYSTEM_TTS_RATE,
  TTS_PROVIDER_OPTIONS,
  TTS_SPLIT_MAX_CHUNK_LENGTH,
  TTS_SPLIT_MODE_OPTIONS,
  TTS_SPLIT_PREFETCH_COUNT,
} from "@/lib/ai/tts";
import { collator } from "@/lib/intl";
import { apiKeyAtomFamily } from "@/lib/jotai/api-key-atoms";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import type { TtsProviderId, TtsSettings, TtsSplitMode } from "@/lib/settings/types";
import { cn } from "@/lib/utils";

type TtsOptionId = TtsProviderId | typeof SYSTEM_TTS_OPTION.id;

const SYSTEM_DEFAULT_VOICE = "__system-default__";

const noApiKeyAtom = atom("");

const SORTED_TTS_PROVIDER_OPTIONS = [...TTS_PROVIDER_OPTIONS].sort((left, right) =>
  collator.compare(left.label, right.label),
);

function getTtsLabel(id: TtsOptionId) {
  return id === SYSTEM_TTS_OPTION.id
    ? SYSTEM_TTS_OPTION.label
    : (TTS_PROVIDER_OPTIONS.find((provider) => provider.id === id)?.label ?? id);
}

function useTtsSettings() {
  const rawTtsSettings = useAtomValue(settingAtoms.TTS);
  const setTtsSettings = useSetAtom(settingAtoms.TTS);
  const ttsSettings = normalizeTtsSettings(rawTtsSettings);

  const updateTtsSettings = (updates: Partial<TtsSettings>) => {
    setTtsSettings({ ...ttsSettings, ...updates });
  };

  return [ttsSettings, updateTtsSettings] as const;
}

function TtsLogo({ id, size = "sm" }: { id: TtsOptionId; size?: "sm" | "lg" }) {
  if (id === SYSTEM_TTS_OPTION.id) {
    return (
      <Avatar size={size}>
        <AvatarFallback aria-label={SYSTEM_TTS_OPTION.label}>
          <IconVolume className="size-4" />
        </AvatarFallback>
      </Avatar>
    );
  }

  return <ProviderLogo id={id} title={getTtsLabel(id)} size={size} />;
}

function useSystemVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
    isSystemTtsAvailable() ? window.speechSynthesis.getVoices() : [],
  );

  useEffect(() => {
    if (!isSystemTtsAvailable()) {
      return;
    }
    const synth = window.speechSynthesis;
    const update = () => setVoices(synth.getVoices());
    update();
    synth.addEventListener("voiceschanged", update);
    return () => synth.removeEventListener("voiceschanged", update);
  }, []);

  return useMemo(() => {
    const language = navigator.language.split("-")[0].toLowerCase();
    const rank = (voice: SpeechSynthesisVoice) =>
      voice.lang.toLowerCase().split(/[-_]/)[0] === language ? 0 : 1;
    return [...voices].sort(
      (a, b) =>
        rank(a) - rank(b) || a.lang.localeCompare(b.lang) || collator.compare(a.name, b.name),
    );
  }, [voices]);
}

function SystemTtsFields({
  settings,
  onChange,
}: {
  settings: TtsSettings["system"];
  onChange: (system: TtsSettings["system"]) => void;
}) {
  const voices = useSystemVoices();

  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="tts-system-voice">Voice</FieldLabel>
        <Select
          value={settings.voice || SYSTEM_DEFAULT_VOICE}
          onValueChange={(voice) =>
            onChange({
              ...settings,
              voice: voice === SYSTEM_DEFAULT_VOICE ? "" : voice,
            })
          }
        >
          <SelectTrigger id="tts-system-voice" className="w-full">
            <SelectValue placeholder="Choose a voice" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={SYSTEM_DEFAULT_VOICE}>System default</SelectItem>
              {settings.voice && !voices.some((voice) => voice.voiceURI === settings.voice) ? (
                <SelectItem value={settings.voice}>{settings.voice}</SelectItem>
              ) : null}
              {voices.map((voice) => (
                <SelectItem key={voice.voiceURI} value={voice.voiceURI}>
                  {voice.name} ({voice.lang})
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <FieldDescription>Uses the voices installed on this device.</FieldDescription>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="tts-system-rate">Speech Rate</FieldLabel>
          <NumberInput
            id="tts-system-rate"
            min={SYSTEM_TTS_RATE.min}
            max={SYSTEM_TTS_RATE.max}
            step="0.05"
            value={settings.rate}
            onValueChange={(rate) => onChange({ ...settings, rate })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="tts-system-pitch">Pitch</FieldLabel>
          <NumberInput
            id="tts-system-pitch"
            min={SYSTEM_TTS_PITCH.min}
            max={SYSTEM_TTS_PITCH.max}
            step="0.05"
            value={settings.pitch}
            onValueChange={(pitch) => onChange({ ...settings, pitch })}
          />
        </Field>
      </div>
    </FieldGroup>
  );
}

function OptionSelect({
  id,
  label,
  value,
  options,
  placeholder,
  onValueChange,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly string[];
  placeholder: string;
  onValueChange: (value: string) => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
}

function TtsApiKeyField({ id }: { id: TtsProviderId }) {
  const apiKey = useAtomValue(apiKeyAtomFamily(`tts-${id}`));
  const setApiKey = useSetAtom(apiKeyAtomFamily(`tts-${id}`));
  const label = getTtsLabel(id);

  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor={`tts-${id}-api-key`}>API Key</FieldLabel>
        <SecretInput
          id={`tts-${id}-api-key`}
          value={apiKey}
          onChange={setApiKey}
          placeholder={`Enter your ${label} API key`}
          showSaveCancel
        />
      </Field>
    </FieldGroup>
  );
}

function OpenAiVoiceFields() {
  const [ttsSettings, updateTtsSettings] = useTtsSettings();
  const settings = ttsSettings.openai;
  const option = TTS_PROVIDER_OPTIONS.find((provider) => provider.id === "openai");
  const update = (openai: Partial<TtsSettings["openai"]>) =>
    updateTtsSettings({ openai: { ...settings, ...openai } });

  return (
    <FieldGroup>
      <div className="grid gap-4 sm:grid-cols-2">
        <OptionSelect
          id="tts-openai-voice"
          label="Voice"
          value={settings.voice}
          options={option?.voices ?? []}
          placeholder="Choose a voice"
          onValueChange={(voice) => update({ voice })}
        />
        <OptionSelect
          id="tts-openai-model"
          label="Voice Model"
          value={settings.model}
          options={option?.models ?? []}
          placeholder="Choose a voice model"
          onValueChange={(model) => update({ model })}
        />
      </div>
      <Field>
        <FieldLabel htmlFor="tts-openai-speed">Speech Rate</FieldLabel>
        <NumberInput
          id="tts-openai-speed"
          min={0.25}
          max={4}
          step="0.05"
          value={settings.speed}
          onValueChange={(speed) => update({ speed })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="tts-openai-instructions">How It Should Sound</FieldLabel>
        <Textarea
          id="tts-openai-instructions"
          value={settings.instructions}
          onChange={(event) => update({ instructions: event.target.value })}
          placeholder="Optional, for example: warm, calm, and conversational"
        />
      </Field>
    </FieldGroup>
  );
}

function GoogleVoiceFields() {
  const [ttsSettings, updateTtsSettings] = useTtsSettings();
  const settings = ttsSettings.google;
  const option = TTS_PROVIDER_OPTIONS.find((provider) => provider.id === "google");
  const update = (google: Partial<TtsSettings["google"]>) =>
    updateTtsSettings({ google: { ...settings, ...google } });

  return (
    <FieldGroup>
      <div className="grid gap-4 sm:grid-cols-2">
        <OptionSelect
          id="tts-google-voice"
          label="Voice"
          value={settings.voice}
          options={option?.voices ?? []}
          placeholder="Choose a voice"
          onValueChange={(voice) => update({ voice })}
        />
        <OptionSelect
          id="tts-google-model"
          label="Voice Model"
          value={settings.model}
          options={option?.models ?? []}
          placeholder="Choose a voice model"
          onValueChange={(model) => update({ model })}
        />
      </div>
      <Field>
        <FieldLabel htmlFor="tts-google-speed">Speech Rate</FieldLabel>
        <NumberInput
          id="tts-google-speed"
          min={0.25}
          max={4}
          step="0.05"
          value={settings.speed}
          onValueChange={(speed) => update({ speed })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="tts-google-instructions">How It Should Sound</FieldLabel>
        <Textarea
          id="tts-google-instructions"
          value={settings.instructions}
          onChange={(event) => update({ instructions: event.target.value })}
          placeholder="Optional, for example: warm, calm, and conversational"
        />
      </Field>
    </FieldGroup>
  );
}

function useElevenLabsSettings() {
  const [ttsSettings, updateTtsSettings] = useTtsSettings();
  const settings = ttsSettings.elevenlabs;
  const update = (elevenlabs: Partial<TtsSettings["elevenlabs"]>) =>
    updateTtsSettings({ elevenlabs: { ...settings, ...elevenlabs } });

  return [settings, update] as const;
}

function ElevenLabsVoiceFields() {
  const [settings, update] = useElevenLabsSettings();
  const option = TTS_PROVIDER_OPTIONS.find((provider) => provider.id === "elevenlabs");

  return (
    <FieldGroup>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="tts-elevenlabs-voice">Voice ID</FieldLabel>
          <Input
            id="tts-elevenlabs-voice"
            value={settings.voice}
            onChange={(event) => update({ voice: event.target.value })}
            placeholder="Paste a voice ID from ElevenLabs"
          />
        </Field>
        <OptionSelect
          id="tts-elevenlabs-model"
          label="Voice Model"
          value={settings.model}
          options={option?.models ?? []}
          placeholder="Choose a voice model"
          onValueChange={(model) => update({ model })}
        />
        <Field>
          <FieldLabel htmlFor="tts-elevenlabs-speed">Speech Rate</FieldLabel>
          <NumberInput
            id="tts-elevenlabs-speed"
            min={0.7}
            max={1.2}
            step="0.05"
            value={settings.speed}
            onValueChange={(speed) => update({ speed })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="tts-elevenlabs-language">Language Code</FieldLabel>
          <Input
            id="tts-elevenlabs-language"
            value={settings.languageCode}
            onChange={(event) => update({ languageCode: event.target.value })}
            placeholder="Optional, for example: en"
          />
        </Field>
      </div>
    </FieldGroup>
  );
}

function ElevenLabsAdvancedFields() {
  const [settings, update] = useElevenLabsSettings();

  return (
    <FieldGroup>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="tts-elevenlabs-stability">Stability</FieldLabel>
          <NumberInput
            id="tts-elevenlabs-stability"
            min={0}
            max={1}
            step="0.05"
            value={settings.stability}
            onValueChange={(stability) => update({ stability })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="tts-elevenlabs-similarity">Voice Match</FieldLabel>
          <NumberInput
            id="tts-elevenlabs-similarity"
            min={0}
            max={1}
            step="0.05"
            value={settings.similarityBoost}
            onValueChange={(similarityBoost) => update({ similarityBoost })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="tts-elevenlabs-style">Style Strength</FieldLabel>
          <NumberInput
            id="tts-elevenlabs-style"
            min={0}
            max={1}
            step="0.05"
            value={settings.style}
            onValueChange={(style) => update({ style })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="tts-elevenlabs-normalization">Text Cleanup</FieldLabel>
          <Select
            value={settings.applyTextNormalization}
            onValueChange={(value) =>
              update({ applyTextNormalization: value as "auto" | "on" | "off" })
            }
          >
            <SelectTrigger id="tts-elevenlabs-normalization" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="auto">Auto</SelectItem>
                <SelectItem value="on">On</SelectItem>
                <SelectItem value="off">Off</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field orientation="horizontal">
        <FieldLabel htmlFor="tts-elevenlabs-speaker-boost">Boost Voice Match</FieldLabel>
        <Switch
          id="tts-elevenlabs-speaker-boost"
          checked={settings.useSpeakerBoost}
          onCheckedChange={(useSpeakerBoost) => update({ useSpeakerBoost })}
        />
      </Field>
    </FieldGroup>
  );
}

function TtsVoiceFields({ id }: { id: TtsOptionId }) {
  const [ttsSettings, updateTtsSettings] = useTtsSettings();

  switch (id) {
    case "system":
      return (
        <SystemTtsFields
          settings={ttsSettings.system}
          onChange={(system) => updateTtsSettings({ system })}
        />
      );
    case "openai":
      return <OpenAiVoiceFields />;
    case "elevenlabs":
      return <ElevenLabsVoiceFields />;
    case "google":
      return <GoogleVoiceFields />;
  }
}

function TtsProviderDialogBody({
  id,
  onOpenChange,
}: {
  id: TtsOptionId;
  onOpenChange: (open: boolean) => void;
}) {
  const [ttsSettings, updateTtsSettings] = useTtsSettings();
  const label = getTtsLabel(id);

  return (
    <>
      <DialogHeader className="flex-row items-center gap-3">
        <TtsLogo id={id} size="lg" />
        <div className="flex min-w-0 flex-col gap-1">
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>Text-to-Speech</DialogDescription>
        </div>
      </DialogHeader>

      {id === SYSTEM_TTS_OPTION.id ? (
        <div className="-mx-4 max-h-[60vh] overflow-y-auto px-4 pt-2 pb-1">
          <TtsVoiceFields id={id} />
        </div>
      ) : (
        <Tabs defaultValue="api" className="min-h-0">
          <TabsList variant="line">
            <TabsTrigger value="api">API</TabsTrigger>
            <TabsTrigger value="voice">Voice</TabsTrigger>
            {id === "elevenlabs" ? <TabsTrigger value="advanced">Advanced</TabsTrigger> : null}
          </TabsList>
          <div className="-mx-4 max-h-[60vh] overflow-y-auto px-4 pt-2 pb-1">
            <TabsContent value="api">
              <TtsApiKeyField id={id} />
            </TabsContent>
            <TabsContent value="voice">
              <TtsVoiceFields id={id} />
            </TabsContent>
            {id === "elevenlabs" ? (
              <TabsContent value="advanced">
                <ElevenLabsAdvancedFields />
              </TabsContent>
            ) : null}
          </div>
        </Tabs>
      )}

      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">Close</Button>
        </DialogClose>
        {ttsSettings.provider !== id ? (
          <Button
            onClick={() => {
              updateTtsSettings({ provider: id });
              onOpenChange(false);
            }}
          >
            Use {label}
          </Button>
        ) : null}
      </DialogFooter>
    </>
  );
}

function TtsProviderItem({ id, selected }: { id: TtsOptionId; selected: boolean }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const apiKey = useAtomValue(
    id === SYSTEM_TTS_OPTION.id ? noApiKeyAtom : apiKeyAtomFamily(`tts-${id}`),
  );
  const label = getTtsLabel(id);
  const radioId = `tts-provider-${id}`;
  const showMissingKeyWarning = selected && id !== SYSTEM_TTS_OPTION.id && !apiKey;

  return (
    <>
      <div className="relative">
        <FieldLabel
          htmlFor={radioId}
          className="has-focus-visible:border-ring has-focus-visible:ring-ring/50 has-focus-visible:ring-3"
        >
          <Field orientation="horizontal">
            <RadioGroupItem value={id} id={radioId} className="sr-only absolute" />
            <TtsLogo id={id} />
            <FieldTitle className="min-w-0">
              <span className="truncate">{label}</span>
              {showMissingKeyWarning ? (
                <AdaptiveTooltip>
                  <AdaptiveTooltipTrigger asChild>
                    <span className="text-muted-foreground inline-flex">
                      <IconAlertTriangle className="size-4" />
                    </span>
                  </AdaptiveTooltipTrigger>
                  <AdaptiveTooltipContent>No API key set</AdaptiveTooltipContent>
                </AdaptiveTooltip>
              ) : null}
            </FieldTitle>
            <span aria-hidden className="size-6 shrink-0" />
          </Field>
        </FieldLabel>
        <Button
          variant="outline"
          size="icon-xs"
          className="absolute top-1/2 right-2.5 -translate-y-1/2"
          aria-label={`Configure ${label}`}
          onClick={() => setDialogOpen(true)}
        >
          <IconSettings />
        </Button>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <TtsProviderDialogBody id={id} onOpenChange={setDialogOpen} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function TtsAdvancedDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [ttsSettings, updateTtsSettings] = useTtsSettings();
  const splitting = ttsSettings.splitting;
  const updateSplitting = (updates: Partial<TtsSettings["splitting"]>) =>
    updateTtsSettings({ splitting: { ...splitting, ...updates } });
  const showPrefetch = ttsSettings.provider !== SYSTEM_TTS_OPTION.id;
  const isDefault =
    splitting.mode === DEFAULT_TTS_SPLIT_SETTINGS.mode &&
    splitting.maxChunkLength === DEFAULT_TTS_SPLIT_SETTINGS.maxChunkLength &&
    splitting.prefetchCount === DEFAULT_TTS_SPLIT_SETTINGS.prefetchCount;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Advanced Text-to-Speech Settings</DialogTitle>
          <DialogDescription>Applies to every voice service.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="tts-split-mode">Split Long Responses</FieldLabel>
            <Select
              value={splitting.mode}
              onValueChange={(value) => updateSplitting({ mode: value as TtsSplitMode })}
            >
              <SelectTrigger id="tts-split-mode" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {TTS_SPLIT_MODE_OPTIONS.map((option) => (
                    <SelectItem key={option.id} value={option.id}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <FieldDescription>
              Start talking after the first part is ready instead of waiting for the whole response.
              Off reads everything in one go, which can take a while for long replies.
            </FieldDescription>
          </Field>
          {splitting.mode !== "off" ? (
            <div className={cn("grid gap-4", showPrefetch && "sm:grid-cols-2")}>
              <Field>
                <FieldLabel htmlFor="tts-split-max-length">Max Part Length</FieldLabel>
                <NumberInput
                  id="tts-split-max-length"
                  integer
                  min={TTS_SPLIT_MAX_CHUNK_LENGTH.min}
                  max={TTS_SPLIT_MAX_CHUNK_LENGTH.max}
                  step="50"
                  value={splitting.maxChunkLength}
                  onValueChange={(maxChunkLength) => updateSplitting({ maxChunkLength })}
                />
                <FieldDescription>
                  Characters per part. Short sentences are grouped up to this length.
                </FieldDescription>
              </Field>
              {showPrefetch ? (
                <Field>
                  <FieldLabel htmlFor="tts-split-prefetch">Parts to Prepare Ahead</FieldLabel>
                  <NumberInput
                    id="tts-split-prefetch"
                    integer
                    min={TTS_SPLIT_PREFETCH_COUNT.min}
                    max={TTS_SPLIT_PREFETCH_COUNT.max}
                    step="1"
                    value={splitting.prefetchCount}
                    onValueChange={(prefetchCount) => updateSplitting({ prefetchCount })}
                  />
                  <FieldDescription>
                    Higher means fewer pauses between parts, but more requests at once.
                  </FieldDescription>
                </Field>
              ) : null}
            </div>
          ) : null}
        </FieldGroup>
        <DialogFooter showCloseButton>
          <Button
            variant="destructive"
            className="sm:mr-auto"
            disabled={isDefault}
            onClick={() => updateTtsSettings({ splitting: DEFAULT_TTS_SPLIT_SETTINGS })}
          >
            <IconRestore data-icon="inline-start" />
            Reset
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function TtsProviders() {
  const [ttsSettings, updateTtsSettings] = useTtsSettings();
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const showSystem = isSystemTtsAvailable() || ttsSettings.provider === SYSTEM_TTS_OPTION.id;
  const providerIds: TtsOptionId[] = [
    ...(showSystem ? [SYSTEM_TTS_OPTION.id] : []),
    ...SORTED_TTS_PROVIDER_OPTIONS.map((provider) => provider.id),
  ];

  return (
    <>
      <RadioGroup
        aria-label="Text-to-Speech provider"
        className="sm:grid-cols-2"
        value={ttsSettings.provider}
        onValueChange={(provider) => updateTtsSettings({ provider: provider as TtsOptionId })}
      >
        {providerIds.map((id) => (
          <TtsProviderItem key={id} id={id} selected={ttsSettings.provider === id} />
        ))}
      </RadioGroup>
      <div className="flex">
        <Button variant="outline" size="sm" onClick={() => setAdvancedOpen(true)}>
          <IconAdjustmentsHorizontal data-icon="inline-start" />
          Advanced
        </Button>
      </div>
      <TtsAdvancedDialog open={advancedOpen} onOpenChange={setAdvancedOpen} />
    </>
  );
}
