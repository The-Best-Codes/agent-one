import { getDefaultStore } from "jotai";

import {
  modelListDataAtom,
  type ModelListData,
  type ModelRecord,
} from "@/lib/ai/models/model-list";
import { fetchLmStudioModels } from "@/lib/ai/providers/lm-studio-models";
import { fetchOllamaModelDetails } from "@/lib/ai/providers/ollama-models";
import { isJsonObject, parseProviderModel } from "@/lib/ai/providers/parse-provider-model";
import { providerFetch } from "@/lib/ai/providers/provider-fetch";
import { type DiscoveredModel, mergeModelFields } from "@/lib/ai/providers/provider-models";
import { LM_STUDIO_PROVIDER_ID, OLLAMA_PROVIDER_ID } from "@/lib/jotai/local-provider-atoms";
import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

const LITELLM_TIMEOUT_MS = 10_000;

function buildRequestHeaders(apiKey?: string, headers?: Record<string, string>) {
  return {
    ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    ...headers,
  };
}

async function fetchModelList(
  url: string,
  headers: Record<string, string>,
): Promise<DiscoveredModel[] | undefined> {
  const response = await providerFetch(url, { method: "GET", headers });
  if (response.status === 404 || response.status === 405) return undefined;
  if (!response.ok) {
    throw new Error(`Failed to fetch models: ${response.status} ${response.statusText}`);
  }

  const json: unknown = await response.json().catch(() => undefined);
  const models = isJsonObject(json) ? (json.data === undefined ? json.models : json.data) : json;
  if (models === null) return [];
  if (!Array.isArray(models)) return undefined;

  return models
    .filter(isJsonObject)
    .flatMap((model) =>
      typeof model.id === "string" && model.id && model.enabled !== false
        ? [parseProviderModel(model.id, model)]
        : [],
    );
}

async function fetchListedModels(baseUrl: string, headers: Record<string, string>) {
  const urls = new Set([
    `${baseUrl.replace(/\/+$/, "")}/models`,
    new URL("/v1/models", baseUrl).toString(),
  ]);

  for (const url of urls) {
    const models = await fetchModelList(url, headers);
    if (models) return models;
  }

  throw new Error(`No model list found for ${baseUrl}`);
}

async function fetchLiteLlmModels(baseUrl: string, headers: Record<string, string>) {
  const url = `${baseUrl.replace(/\/+$/, "").replace(/\/v1$/, "")}/model_group/info`;
  const response = await providerFetch(url, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(LITELLM_TIMEOUT_MS),
  });
  if (!response.ok) return [];

  const json: unknown = await response.json();
  if (!isJsonObject(json) || !Array.isArray(json.data)) return [];

  return json.data.filter(isJsonObject).flatMap((model) => {
    if (typeof model.model_group !== "string") return [];
    const knownValues = Object.entries(model).filter(([, value]) => value !== false);
    return [parseProviderModel(model.model_group, Object.fromEntries(knownValues))];
  });
}

function hasDetails(model: DiscoveredModel) {
  return Boolean(model.contextWindow || model.pricing || model.supportsImageInput !== undefined);
}

function mapDirectoryModel({ id, name, modalities, features, limit, pricing }: ModelRecord) {
  return {
    id,
    name,
    supportsText: modalities?.output?.includes("text"),
    supportsTools: features?.tool_call,
    supportsImages: modalities?.output?.includes("image"),
    supportsImageInput: modalities?.input?.includes("image"),
    supportsAttachments: modalities?.input?.includes("file"),
    supportsReasoning: features?.reasoning,
    contextWindow: limit?.context,
    maxOutputTokens: limit?.output,
    pricing,
  } satisfies DiscoveredModel;
}

function findDirectoryModels(baseUrl: string, directory: ModelListData) {
  const { hostname } = new URL(baseUrl);
  const provider = Object.values(directory).find(({ apiBaseUrl }) => {
    return (
      typeof apiBaseUrl === "string" &&
      URL.canParse(apiBaseUrl) &&
      new URL(apiBaseUrl).hostname === hostname
    );
  });

  return new Map(
    Object.values(provider?.models ?? {}).map((model) => [model.id, mapDirectoryModel(model)]),
  );
}

function toModelKey(id: string) {
  return id
    .slice(id.lastIndexOf("/") + 1)
    .toLowerCase()
    .replace(/:free$/, "")
    .replace(/[^a-z0-9]+/g, "-");
}

function findMostCommon<T>(values: T[]) {
  const counts = new Map<T, number>();
  for (const value of values) {
    if (value !== undefined) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts].reduce<[T, number] | undefined>(
    (best, entry) => (best && best[1] >= entry[1] ? best : entry),
    undefined,
  )?.[0];
}

function guessModels(models: DiscoveredModel[], directory: ModelListData) {
  const matches = new Map(models.map(({ id }) => [toModelKey(id), [] as DiscoveredModel[]]));
  for (const provider of Object.values(directory)) {
    for (const model of Object.values(provider.models)) {
      matches.get(toModelKey(model.id))?.push(mapDirectoryModel(model));
    }
  }

  return new Map(
    [...matches].map(([key, similar]) => {
      const guess = {
        name: findMostCommon(similar.map((model) => model.name)),
        supportsText: findMostCommon(similar.map((model) => model.supportsText)),
        supportsTools: findMostCommon(similar.map((model) => model.supportsTools)),
        supportsImages: findMostCommon(similar.map((model) => model.supportsImages)),
        supportsImageInput: findMostCommon(similar.map((model) => model.supportsImageInput)),
        supportsAttachments: findMostCommon(similar.map((model) => model.supportsAttachments)),
        supportsReasoning: findMostCommon(similar.map((model) => model.supportsReasoning)),
      };
      return [key, guess] as const;
    }),
  );
}

function enrichModels(models: DiscoveredModel[], baseUrl: string) {
  const directory = getDefaultStore().get(modelListDataAtom);
  const directoryModels = findDirectoryModels(baseUrl, directory);
  const guesses = guessModels(models, directory);

  return models.map((model) => {
    const known = directoryModels.get(model.id);
    return mergeModelFields(
      known ? mergeModelFields(known, model) : model,
      guesses.get(toModelKey(model.id)),
    );
  });
}

async function addMissingDetails(
  models: DiscoveredModel[],
  baseUrl: string,
  headers: Record<string, string>,
  providerId?: string,
) {
  if (models.length === 0 || models.some(hasDetails)) return models;

  try {
    const details =
      providerId === OLLAMA_PROVIDER_ID
        ? await fetchOllamaModelDetails(models, baseUrl, headers)
        : await fetchLiteLlmModels(baseUrl, headers);
    const detailsById = new Map(details.map((model) => [model.id, model]));
    return models.map((model) => mergeModelFields(model, detailsById.get(model.id)));
  } catch (error) {
    logger.debug(`No extra model details from ${baseUrl}`, error);
    return models;
  }
}

export async function discoverModels(
  baseUrl: string,
  apiKey?: string,
  headers?: Record<string, string>,
  providerId?: string,
): Promise<DiscoveredModel[]> {
  const requestHeaders = buildRequestHeaders(apiKey, headers);

  if (providerId === LM_STUDIO_PROVIDER_ID) {
    try {
      return await fetchLmStudioModels(baseUrl, requestHeaders);
    } catch (error) {
      logger.warn("LM Studio v1 models API unavailable, falling back to /v1/models", error);
    }
  }

  const listed = await fetchListedModels(baseUrl, requestHeaders);
  const detailed = await addMissingDetails(listed, baseUrl, requestHeaders, providerId);
  return enrichModels(detailed, baseUrl);
}
