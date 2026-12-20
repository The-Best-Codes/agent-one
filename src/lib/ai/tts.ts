import { createElevenLabs, type ElevenLabsSpeechModelOptions } from "@ai-sdk/elevenlabs";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAI, type OpenAISpeechModelOptions } from "@ai-sdk/openai";
import { generateSpeech } from "ai";

import { providerFetch } from "@/lib/ai/providers/provider-fetch";
import type {
  TtsProviderId,
  TtsSettings,
  TtsSplitMode,
  TtsSplitSettings,
  TtsSystemSettings,
} from "@/lib/settings/types";

type LegacyTtsSettings = Partial<TtsSettings> & {
  model?: string;
};

export const TTS_PROVIDER_OPTIONS = [
  {
    id: "openai",
    label: "OpenAI",
    models: [
      "gpt-4o-mini-tts",
      "gpt-4o-mini-tts-2025-12-15",
      "gpt-4o-mini-tts-2025-03-20",
      "tts-1",
      "tts-1-hd",
    ],
    voices: [
      "alloy",
      "ash",
      "ballad",
      "coral",
      "echo",
      "fable",
      "nova",
      "onyx",
      "sage",
      "shimmer",
      "verse",
      "marin",
      "cedar",
    ],
  },
  {
    id: "elevenlabs",
    label: "ElevenLabs",
    models: [
      "eleven_v4",
      "eleven_v4_turbo",
      "eleven_flash_v2_5",
      "eleven_v3",
      "eleven_v3_conversational",
      "eleven_multilingual_v2",
      "eleven_flash_v2",
      "eleven_turbo_v2_5",
      "eleven_turbo_v2",
    ],
    voices: [],
  },
  {
    id: "google",
    label: "Google Gemini",
    models: ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"],
    voices: [
      "Achernar",
      "Achird",
      "Algenib",
      "Algieba",
      "Alnilam",
      "Aoede",
      "Autonoe",
      "Callirrhoe",
      "Charon",
      "Despina",
      "Enceladus",
      "Erinome",
      "Fenrir",
      "Gacrux",
      "Iapetus",
      "Kore",
      "Laomedeia",
      "Leda",
      "Orus",
      "Puck",
      "Pulcherrima",
      "Rasalgethi",
      "Sadachbia",
      "Sadaltager",
      "Schedar",
      "Sulafat",
      "Umbriel",
      "Vindemiatrix",
      "Zephyr",
      "Zubenelgenubi",
    ],
  },
] as const satisfies ReadonlyArray<{
  id: TtsProviderId;
  label: string;
  models: readonly string[];
  voices: readonly string[];
}>;

export const SYSTEM_TTS_OPTION = { id: "system", label: "System Voice" } as const;

export const SYSTEM_TTS_RATE = { min: 0.5, max: 2, default: 1 };
export const SYSTEM_TTS_PITCH = { min: 0, max: 2, default: 1 };

export function isSystemTtsAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export const TTS_SPLIT_MODE_OPTIONS = [
  { id: "off", label: "Off" },
  { id: "sentence", label: "By sentence" },
  { id: "paragraph", label: "By paragraph" },
] as const satisfies ReadonlyArray<{ id: TtsSplitMode; label: string }>;

export const TTS_SPLIT_MAX_CHUNK_LENGTH = { min: 50, max: 4000, default: 400 };
const TTS_SPLIT_FIRST_CHUNK_LENGTH = 120;
export const TTS_SPLIT_PREFETCH_COUNT = { min: 1, max: 5, default: 2 };

function clampNumber(value: unknown, range: { min: number; max: number; default: number }) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return range.default;
  }
  return Math.min(range.max, Math.max(range.min, value));
}

function clampInteger(value: unknown, range: { min: number; max: number; default: number }) {
  return Math.round(clampNumber(value, range));
}

function normalizeTtsSplitSettings(
  settings: Partial<TtsSplitSettings> | undefined,
): TtsSplitSettings {
  return {
    mode: TTS_SPLIT_MODE_OPTIONS.some((option) => option.id === settings?.mode)
      ? (settings?.mode as TtsSplitMode)
      : "sentence",
    maxChunkLength: clampInteger(settings?.maxChunkLength, TTS_SPLIT_MAX_CHUNK_LENGTH),
    prefetchCount: clampInteger(settings?.prefetchCount, TTS_SPLIT_PREFETCH_COUNT),
  };
}

export const DEFAULT_TTS_SPLIT_SETTINGS: TtsSplitSettings = normalizeTtsSplitSettings(undefined);

function segmentSentences(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter(undefined, {
      granularity: "sentence",
    });
    return Array.from(segmenter.segment(text), (segment) => segment.segment);
  }
  return text.match(/[^.!?\n]+(?:[.!?]+|\n+|$)\s*/g) ?? [text];
}

function hardSplit(text: string, maxLength: number): string[] {
  const pieces: string[] = [];
  let rest = text.trim();
  while (rest.length > maxLength) {
    const window = rest.slice(0, maxLength + 1);
    const breakAt = Math.max(
      window.lastIndexOf(", "),
      window.lastIndexOf("; "),
      window.lastIndexOf(": "),
    );
    const cut = breakAt > maxLength / 3 ? breakAt + 1 : window.lastIndexOf(" ");
    const end = cut > 0 ? cut : maxLength;
    pieces.push(rest.slice(0, end).trim());
    rest = rest.slice(end).trim();
  }
  if (rest) {
    pieces.push(rest);
  }
  return pieces;
}

export function splitTtsText(text: string, splitting: TtsSplitSettings): string[] {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }
  if (splitting.mode === "off") {
    return [trimmed];
  }

  const units = (
    splitting.mode === "paragraph" ? trimmed.split(/\n\s*\n/) : segmentSentences(trimmed)
  )
    .map((unit) => unit.trim())
    .filter(Boolean)
    .flatMap((unit) => hardSplit(unit, splitting.maxChunkLength));

  const separator = splitting.mode === "paragraph" ? "\n\n" : " ";
  const firstChunkLength = Math.min(splitting.maxChunkLength, TTS_SPLIT_FIRST_CHUNK_LENGTH);
  const chunks: string[] = [];
  let current = "";
  for (const unit of units) {
    const limit = chunks.length === 0 ? firstChunkLength : splitting.maxChunkLength;
    const joined = current ? `${current}${separator}${unit}` : unit;
    if (joined.length > limit && current) {
      chunks.push(current);
      current = unit;
    } else {
      current = joined;
    }
  }
  if (current) {
    chunks.push(current);
  }
  return chunks;
}

export function getDefaultTtsModel(provider: TtsProviderId): string {
  return TTS_PROVIDER_OPTIONS.find((option) => option.id === provider)?.models[0] ?? "";
}

export function getSelectedTtsModel(settings: TtsSettings): string {
  switch (settings.provider) {
    case "openai":
      return settings.openai.model;
    case "elevenlabs":
      return settings.elevenlabs.model;
    case "google":
      return settings.google.model;
    default:
      return "";
  }
}

const RETIRED_GOOGLE_TTS_MODELS = new Set([
  "gemini-3.1-flash-tts-preview",
  "gemini-2.5-flash-preview-tts",
  "gemini-2.5-pro-preview-tts",
]);

function normalizeGoogleTtsModel(model: string | undefined): string {
  return model && !RETIRED_GOOGLE_TTS_MODELS.has(model) ? model : getDefaultTtsModel("google");
}

export function normalizeTtsSettings(settings: LegacyTtsSettings | undefined): TtsSettings {
  const provider =
    settings?.provider === SYSTEM_TTS_OPTION.id ||
    (settings?.provider && TTS_PROVIDER_OPTIONS.some((option) => option.id === settings.provider))
      ? settings.provider
      : "";

  return {
    provider,
    splitting: normalizeTtsSplitSettings(settings?.splitting),
    openai: {
      model:
        settings?.openai?.model?.trim() || settings?.model?.trim() || getDefaultTtsModel("openai"),
      voice: settings?.openai?.voice?.trim() || "alloy",
      speed: settings?.openai?.speed ?? 1,
      instructions: settings?.openai?.instructions ?? "",
    },
    elevenlabs: {
      model:
        settings?.elevenlabs?.model?.trim() ||
        settings?.model?.trim() ||
        getDefaultTtsModel("elevenlabs"),
      voice: settings?.elevenlabs?.voice?.trim() || "21m00Tcm4TlvDq8ikWAM",
      speed: settings?.elevenlabs?.speed ?? 1,
      languageCode: settings?.elevenlabs?.languageCode?.trim() || "",
      stability: settings?.elevenlabs?.stability ?? 0.5,
      similarityBoost: settings?.elevenlabs?.similarityBoost ?? 0.75,
      style: settings?.elevenlabs?.style ?? 0,
      useSpeakerBoost: settings?.elevenlabs?.useSpeakerBoost ?? false,
      applyTextNormalization: settings?.elevenlabs?.applyTextNormalization ?? "auto",
    },
    google: {
      model: normalizeGoogleTtsModel(settings?.google?.model?.trim() || settings?.model?.trim()),
      voice: settings?.google?.voice?.trim() || "Kore",
      speed: settings?.google?.speed ?? 1,
      instructions: settings?.google?.instructions ?? "",
    },
    system: {
      voice: settings?.system?.voice?.trim() ?? "",
      rate: clampNumber(settings?.system?.rate, SYSTEM_TTS_RATE),
      pitch: clampNumber(settings?.system?.pitch, SYSTEM_TTS_PITCH),
    },
  };
}

export function hasConfiguredTts(settings: TtsSettings): boolean {
  if (settings.provider === SYSTEM_TTS_OPTION.id) {
    return isSystemTtsAvailable();
  }
  return settings.provider !== "" && getSelectedTtsModel(settings).trim() !== "";
}

export function isTtsProviderConfigured(
  settingsInput: TtsSettings,
  apiKeys: Partial<Record<TtsProviderId, string>>,
): boolean {
  const settings = normalizeTtsSettings(settingsInput);

  if (!hasConfiguredTts(settings)) {
    return false;
  }

  if (!settings.provider) {
    return false;
  }

  if (settings.provider === SYSTEM_TTS_OPTION.id) {
    return true;
  }

  return Boolean(apiKeys[settings.provider]?.trim());
}

let activeSystemUtterances: SpeechSynthesisUtterance[] = [];

export function speakWithSystemVoice(
  chunks: string[],
  settings: TtsSystemSettings,
  signal: AbortSignal,
  onStart: () => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const synth = window.speechSynthesis;
    const voice = settings.voice
      ? synth.getVoices().find((candidate) => candidate.voiceURI === settings.voice)
      : undefined;
    let settled = false;

    const finish = (error?: Error) => {
      if (settled) {
        return;
      }
      settled = true;
      signal.removeEventListener("abort", onAbort);
      activeSystemUtterances = activeSystemUtterances.filter(
        (utterance) => !utterances.includes(utterance),
      );
      if (error) {
        synth.cancel();
        reject(error);
      } else {
        resolve();
      }
    };

    const onAbort = () => {
      synth.cancel();
      finish();
    };

    const utterances = chunks.map((chunk, index) => {
      const utterance = new SpeechSynthesisUtterance(chunk);
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      }
      utterance.rate = settings.rate;
      utterance.pitch = settings.pitch;
      if (index === 0) {
        utterance.onstart = onStart;
      }
      if (index === chunks.length - 1) {
        utterance.onend = () => finish();
      }
      utterance.onerror = (event) => {
        if (signal.aborted || event.error === "canceled" || event.error === "interrupted") {
          finish();
          return;
        }
        finish(new Error(`System speech failed: ${event.error}`));
      };
      return utterance;
    });

    if (signal.aborted || utterances.length === 0) {
      finish();
      return;
    }

    signal.addEventListener("abort", onAbort, { once: true });
    activeSystemUtterances.push(...utterances);
    synth.cancel();
    for (const utterance of utterances) {
      synth.speak(utterance);
    }
  });
}

type TtsApiKeys = Record<TtsProviderId, string>;

export async function generateTtsAudio(
  text: string,
  settingsInput: TtsSettings,
  apiKeys: TtsApiKeys,
  abortSignal?: AbortSignal,
): Promise<{ uint8Array: Uint8Array; mediaType: string }> {
  const settings = normalizeTtsSettings(settingsInput);
  const model = getSelectedTtsModel(settings);

  switch (settings.provider) {
    case "openai": {
      const provider = createOpenAI({
        apiKey: apiKeys.openai || "unset",
        fetch: providerFetch,
      });

      const result = await generateSpeech({
        model: provider.speech(model),
        text,
        voice: settings.openai.voice,
        speed: settings.openai.speed,
        instructions: settings.openai.instructions || undefined,
        providerOptions: {
          openai: {
            speed: settings.openai.speed,
            instructions: settings.openai.instructions || undefined,
          } satisfies OpenAISpeechModelOptions,
        },
        abortSignal,
      });

      return {
        uint8Array: result.audio.uint8Array,
        mediaType: result.audio.mediaType,
      };
    }

    case "elevenlabs": {
      const provider = createElevenLabs({
        apiKey: apiKeys.elevenlabs || "unset",
        fetch: providerFetch,
      });

      const result = await generateSpeech({
        model: provider.speech(model),
        text,
        voice: settings.elevenlabs.voice,
        speed: settings.elevenlabs.speed,
        providerOptions: {
          elevenlabs: {
            languageCode: settings.elevenlabs.languageCode || undefined,
            voiceSettings: {
              stability: settings.elevenlabs.stability,
              similarityBoost: settings.elevenlabs.similarityBoost,
              style: settings.elevenlabs.style,
              useSpeakerBoost: settings.elevenlabs.useSpeakerBoost,
            },
            applyTextNormalization: settings.elevenlabs.applyTextNormalization,
          } satisfies ElevenLabsSpeechModelOptions,
        },
        abortSignal,
      });

      return {
        uint8Array: result.audio.uint8Array,
        mediaType: result.audio.mediaType,
      };
    }

    case "google": {
      const provider = createGoogle({
        apiKey: apiKeys.google || "unset",
        fetch: providerFetch,
      });

      const result = await generateSpeech({
        model: provider.speech(model),
        text,
        voice: settings.google.voice,
        speed: undefined,
        instructions: settings.google.instructions || undefined,
        abortSignal,
      });

      return {
        uint8Array: result.audio.uint8Array,
        mediaType: result.audio.mediaType,
      };
    }

    default:
      throw new Error("No text to speech provider selected.");
  }
}
