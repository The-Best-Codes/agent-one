import { BaseDirectory, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { fetch as tauriFetch } from "@tauri-apps/plugin-http";
import { atom, getDefaultStore } from "jotai";
import { z } from "zod";

import { lastModelListSyncTimestampAtom } from "@/lib/jotai/device-atoms";
import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

const MODEL_LIST_SOURCE_URL =
  "https://raw.githubusercontent.com/The-Best-Codes/ai-model-directory/main/data/all.min.json";
const MODEL_LIST_FILENAME = "model-directory.json";
const MODEL_LIST_FETCH_TIMEOUT_MS = 30_000;
export const MODEL_LIST_SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const MODEL_LIST_SYNC_CHECK_INTERVAL_MS = 60 * 60 * 1000;

// eslint-disable-next-line no-control-regex
const controlCharacterPattern = /[\u0000-\u001f\u007f]/;
const safeString = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !controlCharacterPattern.test(value));
const nonnegativeNumber = z.number().nonnegative();
const nonnegativeInteger = z.number().int().nonnegative();
const modality = z.enum(["text", "image", "audio", "video", "file"]);

const modelSchema = z.looseObject({
  id: safeString(200),
  name: safeString(500).optional(),
  release_date: z.coerce.number().positive().optional().catch(undefined),
  features: z
    .looseObject({
      attachment: z.boolean().optional(),
      reasoning: z.boolean().optional(),
      tool_call: z.boolean().optional(),
      structured_output: z.boolean().optional(),
      temperature: z.boolean().optional(),
    })
    .optional(),
  pricing: z
    .looseObject({
      input: nonnegativeNumber.optional(),
      output: nonnegativeNumber.optional(),
      reasoning: nonnegativeNumber.optional(),
      cache_read: nonnegativeNumber.optional(),
      cache_write: nonnegativeNumber.optional(),
      input_audio: nonnegativeNumber.optional(),
      output_audio: nonnegativeNumber.optional(),
    })
    .optional(),
  limit: z
    .looseObject({
      context: nonnegativeInteger.optional(),
      input: nonnegativeInteger.optional(),
      output: nonnegativeInteger.optional(),
    })
    .optional(),
  modalities: z
    .looseObject({
      input: z.array(modality).optional(),
      output: z.array(modality).optional(),
    })
    .optional(),
});

const modelListSchema = z.record(
  z.string(),
  z.looseObject({
    id: z.string().min(1),
    name: z.string().min(1),
    models: z.record(z.string(), modelSchema),
  }),
);

export type ModelRecord = z.infer<typeof modelSchema>;
export type ModelPricing = NonNullable<ModelRecord["pricing"]>;
export type ModelListData = z.infer<typeof modelListSchema>;

const DEFAULT_MODEL_LIST: ModelListData = {
  "agent-one": {
    id: "agent-one",
    name: "AgentOne",
    models: {
      auto: {
        id: "agent-one-auto",
        name: "Default",
        features: { tool_call: true, attachment: true, reasoning: true },
        modalities: { input: ["text", "image", "file"], output: ["text"] },
        limit: { context: 100000, output: 32000 },
      },
    },
  },
};

export const downloadedModelListAtom = atom<ModelListData | null>(null);
export const modelListStartupCompleteAtom = atom(false);
export const modelListDataAtom = atom((get) => ({
  ...get(downloadedModelListAtom),
  ...DEFAULT_MODEL_LIST,
}));
export const modelListStatusAtom = atom((get) => ({
  hasDownloadedList: get(downloadedModelListAtom) !== null,
  isStartupComplete: get(modelListStartupCompleteAtom),
  fetchedAt: get(lastModelListSyncTimestampAtom),
}));

export interface ModelListUpdateResult {
  ok: boolean;
  error?: string;
  providerCount?: number;
  modelCount?: number;
  fetchedAt?: number;
}

function countModels(data: ModelListData): number {
  return Object.values(data).reduce(
    (total, provider) => total + Object.keys(provider.models).length,
    0,
  );
}

function parseModelList(raw: string): ModelListData {
  const data = modelListSchema.parse(JSON.parse(raw));
  if (countModels(data) === 0) throw new Error("Model list is empty");
  return data;
}

export async function loadPersistedModelList(): Promise<void> {
  try {
    const raw = await readTextFile(MODEL_LIST_FILENAME, {
      baseDir: BaseDirectory.AppLocalData,
    });
    getDefaultStore().set(downloadedModelListAtom, parseModelList(raw));
  } catch (error) {
    logger.warn("Failed to load persisted model directory", error);
    getDefaultStore().set(downloadedModelListAtom, null);
  }
}

let updatePromise: Promise<ModelListUpdateResult> | null = null;

export function updateModelList(): Promise<ModelListUpdateResult> {
  updatePromise ??= refreshModelList().finally(() => {
    updatePromise = null;
  });
  return updatePromise;
}

async function refreshModelList(): Promise<ModelListUpdateResult> {
  let raw: string;
  let data: ModelListData;

  try {
    const response = await tauriFetch(MODEL_LIST_SOURCE_URL, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(MODEL_LIST_FETCH_TIMEOUT_MS),
    });
    if (!response.ok) {
      logger.error(`Failed to download model directory: status ${response.status}`);
      return { ok: false, error: `Request failed with status ${response.status}` };
    }
    raw = await response.text();
    data = parseModelList(raw);
  } catch (error) {
    logger.error("Failed to download or parse model directory", error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Failed to update model list",
    };
  }

  try {
    await writeTextFile(MODEL_LIST_FILENAME, raw, { baseDir: BaseDirectory.AppLocalData });
  } catch (error) {
    logger.error("Failed to save model directory", error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Failed to save model list",
    };
  }

  const fetchedAt = Date.now();
  const store = getDefaultStore();
  store.set(downloadedModelListAtom, data);
  store.set(lastModelListSyncTimestampAtom, fetchedAt);

  return {
    ok: true,
    providerCount: Object.keys(data).length + 1,
    modelCount: countModels(data) + 1,
    fetchedAt,
  };
}
