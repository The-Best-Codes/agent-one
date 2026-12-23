import type { ModelListData, ModelRecord } from "@/lib/ai/models/model-list";

export interface ProviderModelMetadata {
  id: string;
  name?: string;
  supportsText: boolean;
  supportsTools: boolean;
  supportsImages: boolean;
  supportsImageInput?: boolean;
  supportsAttachments?: boolean;
  supportsReasoning?: boolean;
  contextWindow?: number;
  maxOutputTokens?: number;
}

export function getProviderModelName(model: ProviderModelMetadata) {
  return model.name?.trim() || model.id;
}

export function mapDirectoryModelToMetadata(model: ModelRecord): ProviderModelMetadata {
  const inputModalities = model.modalities?.input ?? [];
  const outputModalities = model.modalities?.output ?? [];

  return {
    id: model.id,
    name: model.name,
    supportsText: outputModalities.includes("text"),
    supportsTools: model.features?.tool_call ?? false,
    supportsImages: outputModalities.includes("image"),
    supportsImageInput: inputModalities.includes("image"),
    supportsAttachments: inputModalities.includes("file"),
    supportsReasoning: model.features?.reasoning ?? false,
    contextWindow: model.limit?.context,
    maxOutputTokens: model.limit?.output,
  };
}

export function normalizeProviderModelMetadata(
  model: Pick<ProviderModelMetadata, "id"> & Partial<ProviderModelMetadata>,
): ProviderModelMetadata {
  return {
    id: model.id,
    name: model.name,
    supportsText: model.supportsText ?? true,
    supportsTools: model.supportsTools ?? false,
    supportsImages: model.supportsImages ?? false,
    supportsImageInput: model.supportsImageInput,
    supportsAttachments: model.supportsAttachments,
    supportsReasoning: model.supportsReasoning,
    contextWindow: model.contextWindow,
    maxOutputTokens: model.maxOutputTokens,
  };
}

export function getBuiltInProviderModels(providerId: string, modelDirectoryData: ModelListData) {
  return Object.values(modelDirectoryData[providerId]?.models ?? {}).map(
    mapDirectoryModelToMetadata,
  );
}

export type UpdateModels = (models: ProviderModelMetadata[]) => ProviderModelMetadata[];

export function mergeDiscoveredModels(
  existingModels: ProviderModelMetadata[],
  discoveredModels: ProviderModelMetadata[],
  excludedIds: ReadonlySet<string>,
) {
  const existingById = new Map(existingModels.map((model) => [model.id, model]));
  const merged = discoveredModels
    .filter((model) => !excludedIds.has(model.id))
    .map((model) => {
      const existing = existingById.get(model.id);
      if (!existing) {
        return model;
      }

      if (
        (existing.contextWindow !== undefined || model.contextWindow === undefined) &&
        (existing.maxOutputTokens !== undefined || model.maxOutputTokens === undefined)
      ) {
        return existing;
      }

      return {
        ...existing,
        contextWindow: existing.contextWindow ?? model.contextWindow,
        maxOutputTokens: existing.maxOutputTokens ?? model.maxOutputTokens,
      };
    });
  const mergedIds = new Set(merged.map((model) => model.id));

  return [...merged, ...existingModels.filter((model) => !mergedIds.has(model.id))];
}

export function haveModelsChanged(
  previous: ProviderModelMetadata[],
  next: ProviderModelMetadata[],
) {
  return next.length !== previous.length || next.some((model, index) => model !== previous[index]);
}
