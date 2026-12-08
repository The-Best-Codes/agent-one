import { createElevenLabs, type ElevenLabsSpeechModelOptions } from "@ai-sdk/elevenlabs";
import { createGoogle } from "@ai-sdk/google";
import { createHume, type HumeSpeechModelOptions } from "@ai-sdk/hume";
import { createOpenAI, type OpenAISpeechModelOptions } from "@ai-sdk/openai";
import { generateSpeech } from "ai";

import { providerFetch } from "@/lib/ai/providers/provider-fetch";
import type {
  TtsProviderId,
  TtsSettings,
  TtsSplitMode,
  TtsSplitSettings,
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
      "eleven_v3",
      "eleven_multilingual_v2",
      "eleven_flash_v2_5",
      "eleven_flash_v2",
      "eleven_turbo_v2_5",
      "eleven_turbo_v2",
    ],
    voices: [],
  },
  {
    id: "hume",
    label: "Hume",
    models: ["default"],
    voices: [],
  },
  {
    id: "google",
    label: "Google Gemini",
    models: [
      "gemini-3.8-flash-tts",
      "gemini-3.8-flash-lite-tts",
      "gemini-3.1-flash-tts-preview",
      "gemini-2.5-flash-preview-tts",
      "gemini-2.5-pro-preview-tts",
    ],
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

export const TTS_SPLIT_MODE_OPTIONS = [
  { id: "off", label: "Off" },
  { id: "sentence", label: "By sentence" },
  { id: "paragraph", label: "By paragraph" },
] as const satisfies ReadonlyArray<{ id: TtsSplitMode; label: string }>;

export const TTS_SPLIT_MAX_CHUNK_LENGTH = { min: 50, max: 4000, default: 400 };
const TTS_SPLIT_FIRST_CHUNK_LENGTH = 120;
export const TTS_SPLIT_PREFETCH_COUNT = { min: 1, max: 5, default: 2 };

function clampInteger(value: unknown, range: { min: number; max: number; default: number }) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return range.default;
  }
  return Math.min(range.max, Math.max(range.min, Math.round(value)));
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
    case "hume":
      return settings.hume.model;
    case "google":
      return settings.google.model;
    default:
      return "";
  }
}

export function normalizeTtsSettings(settings: LegacyTtsSettings | undefined): TtsSettings {
  const provider =
    settings?.provider && TTS_PROVIDER_OPTIONS.some((option) => option.id === settings.provider)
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
    hume: {
      model: settings?.hume?.model?.trim() || settings?.model?.trim() || getDefaultTtsModel("hume"),
      voice: settings?.hume?.voice?.trim() || "d8ab67c6-953d-4bd8-9370-8fa53a0f1453",
      speed: settings?.hume?.speed ?? 1,
      instructions: settings?.hume?.instructions ?? "",
    },
    google: {
      model:
        settings?.google?.model?.trim() || settings?.model?.trim() || getDefaultTtsModel("google"),
      voice: settings?.google?.voice?.trim() || "Kore",
      speed: settings?.google?.speed ?? 1,
      instructions: settings?.google?.instructions ?? "",
    },
  };
}

export function hasConfiguredTts(settings: TtsSettings): boolean {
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

  return Boolean(apiKeys[settings.provider]?.trim());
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

    case "hume": {
      const provider = createHume({
        apiKey: apiKeys.hume || "unset",
        fetch: providerFetch,
      });

      const result = await generateSpeech({
        model: provider.speech(),
        text,
        voice: settings.hume.voice,
        speed: settings.hume.speed,
        instructions: settings.hume.instructions || undefined,
        providerOptions: {
          hume: {} satisfies HumeSpeechModelOptions,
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
