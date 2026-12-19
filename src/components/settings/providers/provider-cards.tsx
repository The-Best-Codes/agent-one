import { IconInfoCircle, IconPlugConnected } from "@tabler/icons-react";
import { useAtomValue, useSetAtom } from "jotai";
import { useEffect, useMemo, useState } from "react";

import { SearchInput } from "@/components/common/search-input";
import { SecretInput } from "@/components/common/secret-input";
import { NumberInput } from "@/components/settings/setting-controls";
import { SettingsLink } from "@/components/settings/settings-link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { modelListStatusAtom } from "@/lib/ai/models/model-list";
import { hasEnvKey, PROVIDER_REGISTRY } from "@/lib/ai/providers/registry";
import {
  isSystemTtsAvailable,
  SYSTEM_TTS_OPTION,
  SYSTEM_TTS_PITCH,
  SYSTEM_TTS_RATE,
  TTS_PROVIDER_OPTIONS,
  TTS_SPLIT_MAX_CHUNK_LENGTH,
  TTS_SPLIT_MODE_OPTIONS,
  TTS_SPLIT_PREFETCH_COUNT,
  getSelectedTtsModel,
  normalizeTtsSettings,
} from "@/lib/ai/tts";
import { apiKeyAtomFamily } from "@/lib/jotai/api-key-atoms";
import {
  deleteCustomProviderApiKeyAtom,
  setCustomProviderApiKeyAtom,
} from "@/lib/jotai/custom-provider-api-key-atoms";
import {
  addCustomProviderAtom,
  customProviderIdsAtom,
  customProviderSearchItemsAtom,
  deleteCustomProviderAtom,
  type NewCustomProviderData,
} from "@/lib/jotai/custom-provider-atoms";
import {
  localProviderIdsAtom,
  localProviderSearchItemsAtom,
} from "@/lib/jotai/local-provider-atoms";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import type { TtsSettings, TtsSplitMode } from "@/lib/settings/types";

import { AddProviderDropdown } from "./add-provider-dropdown";
import {
  BuiltInProviderListItem,
  CustomProviderListItem,
  LocalProviderListItem,
} from "./provider-list-item";
import { VirtualizedProviderList } from "./virtualized-provider-list";
export function ProvidersIntro() {
  const { hasDownloadedList, isStartupComplete } = useAtomValue(modelListStatusAtom);

  if (!isStartupComplete || hasDownloadedList) return null;

  return (
    <Alert>
      <IconInfoCircle />
      <AlertTitle>Model list missing</AlertTitle>
      <AlertDescription>
        Built-in provider models won&apos;t appear in the model selector until the model list is
        downloaded.{" "}
        <SettingsLink id="setting-model-directory">Download the model list</SettingsLink>.
      </AlertDescription>
    </Alert>
  );
}

export function BuiltInProviders() {
  const [searchQuery, setSearchQuery] = useState("");
  const normalizedBuiltInQuery = searchQuery.trim().toLowerCase();

  const filteredBuiltInProviders = useMemo(
    () =>
      PROVIDER_REGISTRY.filter(
        (provider) =>
          provider.id !== "agent-one" &&
          provider.label.toLowerCase().includes(normalizedBuiltInQuery),
      ),
    [normalizedBuiltInQuery],
  );

  return (
    <>
      <SearchInput
        placeholder="Search built-in providers..."
        value={searchQuery}
        onChange={(event) => {
          setSearchQuery(event.target.value);
        }}
      />

      {filteredBuiltInProviders.length > 0 ? (
        <VirtualizedProviderList
          items={filteredBuiltInProviders}
          getKey={(provider) => provider.id}
          label="Built-in providers"
          searchQuery={normalizedBuiltInQuery}
          renderItem={(provider) => (
            <BuiltInProviderListItem
              providerId={provider.id}
              label={provider.label}
              hasEnvKey={hasEnvKey(provider.id)}
            />
          )}
        />
      ) : (
        <p className="text-muted-foreground py-4 text-center text-sm">
          No built-in providers found.
        </p>
      )}
    </>
  );
}

export function LocalProviders() {
  const [searchQuery, setSearchQuery] = useState("");
  const localProviderIds = useAtomValue(localProviderIdsAtom);
  const localProviderSearchItems = useAtomValue(localProviderSearchItemsAtom);
  const normalizedLocalQuery = searchQuery.trim().toLowerCase();

  const filteredLocalProviderIds = useMemo(() => {
    if (!normalizedLocalQuery) {
      return localProviderIds;
    }

    return localProviderSearchItems
      .filter((provider) => provider.name.toLowerCase().includes(normalizedLocalQuery))
      .map((provider) => provider.id);
  }, [localProviderIds, localProviderSearchItems, normalizedLocalQuery]);

  return (
    <>
      <SearchInput
        placeholder="Search self-hosted providers..."
        value={searchQuery}
        onChange={(event) => {
          setSearchQuery(event.target.value);
        }}
      />

      {filteredLocalProviderIds.length > 0 ? (
        <VirtualizedProviderList
          items={filteredLocalProviderIds}
          getKey={(providerId) => providerId}
          label="Self-hosted providers"
          searchQuery={normalizedLocalQuery}
          renderItem={(providerId) => <LocalProviderListItem providerId={providerId} />}
        />
      ) : (
        <p className="text-muted-foreground py-4 text-center text-sm">
          No self-hosted providers found.
        </p>
      )}
    </>
  );
}

export function CustomProviders() {
  const [searchQuery, setSearchQuery] = useState("");
  const customProviderIds = useAtomValue(customProviderIdsAtom);
  const customProviderSearchItems = useAtomValue(customProviderSearchItemsAtom);
  const addCustomProvider = useSetAtom(addCustomProviderAtom);
  const deleteCustomProvider = useSetAtom(deleteCustomProviderAtom);
  const setCustomProviderApiKey = useSetAtom(setCustomProviderApiKeyAtom);
  const deleteCustomProviderApiKey = useSetAtom(deleteCustomProviderApiKeyAtom);
  const normalizedCustomQuery = searchQuery.trim().toLowerCase();

  const filteredCustomProviderIds = useMemo(() => {
    if (!normalizedCustomQuery) {
      return customProviderIds;
    }

    return customProviderSearchItems
      .filter((provider) => provider.name.toLowerCase().includes(normalizedCustomQuery))
      .map((provider) => provider.id);
  }, [customProviderIds, customProviderSearchItems, normalizedCustomQuery]);

  const handleAddProvider = (data: NewCustomProviderData, apiKey: string) => {
    const providerId = addCustomProvider(data);

    if (apiKey) {
      void setCustomProviderApiKey(providerId, apiKey);
    }
  };

  const handleDeleteProvider = (providerId: string) => {
    deleteCustomProvider(providerId);
    void deleteCustomProviderApiKey(providerId);
  };

  return (
    <>
      <div className="flex gap-2">
        <SearchInput
          placeholder="Search custom providers..."
          value={searchQuery}
          onChange={(event) => {
            setSearchQuery(event.target.value);
          }}
          containerClassName="flex-1"
        />

        <AddProviderDropdown onAddProvider={handleAddProvider} />
      </div>

      {customProviderIds.length === 0 ? (
        <Empty className="bg-muted/20 border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconPlugConnected />
            </EmptyMedia>
            <EmptyTitle>No custom providers yet</EmptyTitle>
            <EmptyDescription>
              Add an OpenAI-compatible provider, then configure its models and metadata here.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <AddProviderDropdown onAddProvider={handleAddProvider} />
          </EmptyContent>
        </Empty>
      ) : filteredCustomProviderIds.length > 0 ? (
        <VirtualizedProviderList
          items={filteredCustomProviderIds}
          getKey={(providerId) => providerId}
          label="Custom providers"
          searchQuery={normalizedCustomQuery}
          renderItem={(providerId) => (
            <CustomProviderListItem
              providerId={providerId}
              onDelete={() => handleDeleteProvider(providerId)}
            />
          )}
        />
      ) : (
        <p className="text-muted-foreground py-4 text-center text-sm">No custom providers found.</p>
      )}
    </>
  );
}

const SYSTEM_DEFAULT_VOICE = "__system-default__";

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
      (a, b) => rank(a) - rank(b) || a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name),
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
    <>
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
          <SelectTrigger id="tts-system-voice" className="w-full md:max-w-96">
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
        <FieldDescription>
          Uses the voices installed on this device. Works offline and needs no API key.
        </FieldDescription>
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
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
    </>
  );
}

export function TtsProviders() {
  const rawTtsSettings = useAtomValue(settingAtoms.TTS);
  const setTtsSettings = useSetAtom(settingAtoms.TTS);
  const setOpenAiTtsApiKey = useSetAtom(apiKeyAtomFamily("tts-openai"));
  const setElevenLabsTtsApiKey = useSetAtom(apiKeyAtomFamily("tts-elevenlabs"));
  const setGoogleTtsApiKey = useSetAtom(apiKeyAtomFamily("tts-google"));
  const ttsSettings = normalizeTtsSettings(rawTtsSettings);
  const selectedTtsProvider = TTS_PROVIDER_OPTIONS.find(
    (provider) => provider.id === ttsSettings.provider,
  );
  const selectedTtsModel = getSelectedTtsModel(ttsSettings);
  const openAiTtsApiKey = useAtomValue(apiKeyAtomFamily("tts-openai"));
  const elevenLabsTtsApiKey = useAtomValue(apiKeyAtomFamily("tts-elevenlabs"));
  const googleTtsApiKey = useAtomValue(apiKeyAtomFamily("tts-google"));

  const updateTtsSettings = (updates: Partial<typeof ttsSettings>) => {
    setTtsSettings({
      ...ttsSettings,
      ...updates,
    });
  };

  return (
    <>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="tts-provider">Provider</FieldLabel>
          <Select
            value={ttsSettings.provider}
            onValueChange={(value) => {
              const provider = value as TtsSettings["provider"];

              updateTtsSettings({
                provider,
              });
            }}
          >
            <SelectTrigger id="tts-provider" className="w-full md:max-w-96">
              <SelectValue placeholder="Choose a voice provider" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {isSystemTtsAvailable() || ttsSettings.provider === SYSTEM_TTS_OPTION.id ? (
                  <SelectItem value={SYSTEM_TTS_OPTION.id}>{SYSTEM_TTS_OPTION.label}</SelectItem>
                ) : null}
                {TTS_PROVIDER_OPTIONS.map((provider) => (
                  <SelectItem key={provider.id} value={provider.id}>
                    {provider.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <FieldDescription>
            Pick the service you want to use when you tap the speaker button.
          </FieldDescription>
        </Field>

        {ttsSettings.provider === SYSTEM_TTS_OPTION.id ? (
          <SystemTtsFields
            settings={ttsSettings.system}
            onChange={(system) => updateTtsSettings({ system })}
          />
        ) : (
          <Field>
            <FieldLabel htmlFor="tts-model">Voice Model</FieldLabel>
            <Select
              value={selectedTtsModel}
              onValueChange={(model) => {
                if (ttsSettings.provider === "openai") {
                  updateTtsSettings({
                    openai: { ...ttsSettings.openai, model },
                  });
                } else if (ttsSettings.provider === "elevenlabs") {
                  updateTtsSettings({
                    elevenlabs: { ...ttsSettings.elevenlabs, model },
                  });
                } else if (ttsSettings.provider === "google") {
                  updateTtsSettings({
                    google: { ...ttsSettings.google, model },
                  });
                }
              }}
              disabled={!selectedTtsProvider}
            >
              <SelectTrigger id="tts-model" className="w-full md:max-w-96">
                <SelectValue placeholder="Choose a voice model" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {(selectedTtsProvider?.models ?? []).map((model) => (
                    <SelectItem key={model} value={model}>
                      {model}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        )}

        {ttsSettings.provider === "openai" ? (
          <Field>
            <FieldLabel htmlFor="tts-openai-api-key">API Key</FieldLabel>
            <SecretInput
              id="tts-openai-api-key"
              value={openAiTtsApiKey}
              onChange={setOpenAiTtsApiKey}
              placeholder="Enter your OpenAI API key"
              showSaveCancel
            />
          </Field>
        ) : null}

        {ttsSettings.provider === "elevenlabs" ? (
          <Field>
            <FieldLabel htmlFor="tts-elevenlabs-api-key">API Key</FieldLabel>
            <SecretInput
              id="tts-elevenlabs-api-key"
              value={elevenLabsTtsApiKey}
              onChange={setElevenLabsTtsApiKey}
              placeholder="Enter your ElevenLabs API key"
              showSaveCancel
            />
          </Field>
        ) : null}

        {ttsSettings.provider === "google" ? (
          <Field>
            <FieldLabel htmlFor="tts-google-api-key">API Key</FieldLabel>
            <SecretInput
              id="tts-google-api-key"
              value={googleTtsApiKey}
              onChange={setGoogleTtsApiKey}
              placeholder="Enter your Google Generative AI API key"
              showSaveCancel
            />
          </Field>
        ) : null}

        {ttsSettings.provider === "openai" ? (
          <>
            <Field>
              <FieldLabel htmlFor="tts-openai-voice">Voice</FieldLabel>
              <Select
                value={ttsSettings.openai.voice}
                onValueChange={(voice) =>
                  updateTtsSettings({
                    openai: { ...ttsSettings.openai, voice },
                  })
                }
              >
                <SelectTrigger id="tts-openai-voice" className="w-full md:max-w-96">
                  <SelectValue placeholder="Choose a voice" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {TTS_PROVIDER_OPTIONS.find((provider) => provider.id === "openai")?.voices.map(
                      (voice) => (
                        <SelectItem key={voice} value={voice}>
                          {voice}
                        </SelectItem>
                      ),
                    )}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="tts-openai-speed">Speech Rate</FieldLabel>
              <NumberInput
                id="tts-openai-speed"
                min={0.25}
                max={4}
                step="0.05"
                value={ttsSettings.openai.speed}
                onValueChange={(speed) =>
                  updateTtsSettings({ openai: { ...ttsSettings.openai, speed } })
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="tts-openai-instructions">How It Should Sound</FieldLabel>
              <Textarea
                id="tts-openai-instructions"
                value={ttsSettings.openai.instructions}
                onChange={(event) =>
                  updateTtsSettings({
                    openai: { ...ttsSettings.openai, instructions: event.target.value },
                  })
                }
                placeholder="Optional, for example: warm, calm, and conversational"
              />
            </Field>
          </>
        ) : null}

        {ttsSettings.provider === "elevenlabs" ? (
          <>
            <Field>
              <FieldLabel htmlFor="tts-elevenlabs-voice">Voice ID</FieldLabel>
              <Input
                id="tts-elevenlabs-voice"
                value={ttsSettings.elevenlabs.voice}
                onChange={(event) =>
                  updateTtsSettings({
                    elevenlabs: { ...ttsSettings.elevenlabs, voice: event.target.value },
                  })
                }
                placeholder="Paste a voice ID from ElevenLabs"
              />
            </Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="tts-elevenlabs-speed">Speech Rate</FieldLabel>
                <NumberInput
                  id="tts-elevenlabs-speed"
                  min={0.7}
                  max={1.2}
                  step="0.05"
                  value={ttsSettings.elevenlabs.speed}
                  onValueChange={(speed) =>
                    updateTtsSettings({ elevenlabs: { ...ttsSettings.elevenlabs, speed } })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="tts-elevenlabs-language">Language Code</FieldLabel>
                <Input
                  id="tts-elevenlabs-language"
                  value={ttsSettings.elevenlabs.languageCode}
                  onChange={(event) =>
                    updateTtsSettings({
                      elevenlabs: {
                        ...ttsSettings.elevenlabs,
                        languageCode: event.target.value,
                      },
                    })
                  }
                  placeholder="Optional, for example: en"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="tts-elevenlabs-stability">Stability</FieldLabel>
                <NumberInput
                  id="tts-elevenlabs-stability"
                  min={0}
                  max={1}
                  step="0.05"
                  value={ttsSettings.elevenlabs.stability}
                  onValueChange={(stability) =>
                    updateTtsSettings({ elevenlabs: { ...ttsSettings.elevenlabs, stability } })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="tts-elevenlabs-similarity">Voice Match</FieldLabel>
                <NumberInput
                  id="tts-elevenlabs-similarity"
                  min={0}
                  max={1}
                  step="0.05"
                  value={ttsSettings.elevenlabs.similarityBoost}
                  onValueChange={(similarityBoost) =>
                    updateTtsSettings({
                      elevenlabs: { ...ttsSettings.elevenlabs, similarityBoost },
                    })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="tts-elevenlabs-style">Style Strength</FieldLabel>
                <NumberInput
                  id="tts-elevenlabs-style"
                  min={0}
                  max={1}
                  step="0.05"
                  value={ttsSettings.elevenlabs.style}
                  onValueChange={(style) =>
                    updateTtsSettings({ elevenlabs: { ...ttsSettings.elevenlabs, style } })
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="tts-elevenlabs-normalization">Text Cleanup</FieldLabel>
                <Select
                  value={ttsSettings.elevenlabs.applyTextNormalization}
                  onValueChange={(value) =>
                    updateTtsSettings({
                      elevenlabs: {
                        ...ttsSettings.elevenlabs,
                        applyTextNormalization: value as "auto" | "on" | "off",
                      },
                    })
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
                checked={ttsSettings.elevenlabs.useSpeakerBoost}
                onCheckedChange={(useSpeakerBoost) =>
                  updateTtsSettings({
                    elevenlabs: { ...ttsSettings.elevenlabs, useSpeakerBoost },
                  })
                }
              />
            </Field>
          </>
        ) : null}

        {ttsSettings.provider === "google" ? (
          <>
            <Field>
              <FieldLabel htmlFor="tts-google-voice">Voice</FieldLabel>
              <Select
                value={ttsSettings.google.voice}
                onValueChange={(voice) =>
                  updateTtsSettings({
                    google: { ...ttsSettings.google, voice },
                  })
                }
              >
                <SelectTrigger id="tts-google-voice" className="w-full md:max-w-96">
                  <SelectValue placeholder="Choose a voice" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {TTS_PROVIDER_OPTIONS.find((provider) => provider.id === "google")?.voices.map(
                      (voice) => (
                        <SelectItem key={voice} value={voice}>
                          {voice}
                        </SelectItem>
                      ),
                    )}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="tts-google-speed">Speech Rate</FieldLabel>
              <NumberInput
                id="tts-google-speed"
                min={0.25}
                max={4}
                step="0.05"
                value={ttsSettings.google.speed}
                onValueChange={(speed) =>
                  updateTtsSettings({ google: { ...ttsSettings.google, speed } })
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="tts-google-instructions">How It Should Sound</FieldLabel>
              <Textarea
                id="tts-google-instructions"
                value={ttsSettings.google.instructions}
                onChange={(event) =>
                  updateTtsSettings({
                    google: { ...ttsSettings.google, instructions: event.target.value },
                  })
                }
                placeholder="Optional, for example: warm, calm, and conversational"
              />
            </Field>
          </>
        ) : null}

        {ttsSettings.provider ? (
          <>
            <FieldSeparator />
            <Field>
              <FieldLabel htmlFor="tts-split-mode">Split Long Responses</FieldLabel>
              <Select
                value={ttsSettings.splitting.mode}
                onValueChange={(value) =>
                  updateTtsSettings({
                    splitting: {
                      ...ttsSettings.splitting,
                      mode: value as TtsSplitMode,
                    },
                  })
                }
              >
                <SelectTrigger id="tts-split-mode" className="w-full md:max-w-96">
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
                Start talking after the first part is ready instead of waiting for the whole
                response. Off reads everything in one go, which can take a while for long replies.
              </FieldDescription>
            </Field>
            {ttsSettings.splitting.mode !== "off" ? (
              <div className="grid gap-4 md:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="tts-split-max-length">Max Part Length</FieldLabel>
                  <NumberInput
                    id="tts-split-max-length"
                    integer
                    min={TTS_SPLIT_MAX_CHUNK_LENGTH.min}
                    max={TTS_SPLIT_MAX_CHUNK_LENGTH.max}
                    step="50"
                    value={ttsSettings.splitting.maxChunkLength}
                    onValueChange={(maxChunkLength) =>
                      updateTtsSettings({
                        splitting: { ...ttsSettings.splitting, maxChunkLength },
                      })
                    }
                  />
                  <FieldDescription>
                    Characters per part. Short sentences are grouped up to this length.
                  </FieldDescription>
                </Field>
                {ttsSettings.provider !== SYSTEM_TTS_OPTION.id ? (
                  <Field>
                    <FieldLabel htmlFor="tts-split-prefetch">Parts to Prepare Ahead</FieldLabel>
                    <NumberInput
                      id="tts-split-prefetch"
                      integer
                      min={TTS_SPLIT_PREFETCH_COUNT.min}
                      max={TTS_SPLIT_PREFETCH_COUNT.max}
                      step="1"
                      value={ttsSettings.splitting.prefetchCount}
                      onValueChange={(prefetchCount) =>
                        updateTtsSettings({
                          splitting: { ...ttsSettings.splitting, prefetchCount },
                        })
                      }
                    />
                    <FieldDescription>
                      Higher means fewer pauses between parts, but more requests at once.
                    </FieldDescription>
                  </Field>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </FieldGroup>
    </>
  );
}
