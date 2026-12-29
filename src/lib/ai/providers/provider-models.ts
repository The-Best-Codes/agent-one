import type { ModelListData, ModelPricing, ModelRecord } from "@/lib/ai/models/model-list";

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
  pricing?: ModelPricing;
  editedFields?: ModelField[];
}

export type DiscoveredModel = Pick<ProviderModelMetadata, "id"> &
  Partial<Omit<ProviderModelMetadata, "editedFields">> & {
    guess?: Partial<Omit<ProviderModelMetadata, "id" | "editedFields">>;
  };

const MODEL_FIELDS = [
  "name",
  "supportsText",
  "supportsTools",
  "supportsImages",
  "supportsImageInput",
  "supportsAttachments",
  "supportsReasoning",
  "contextWindow",
  "maxOutputTokens",
  "pricing",
] as const;

type ModelField = (typeof MODEL_FIELDS)[number];

const DISCOVERY_DEFAULTS = {
  supportsText: true,
  supportsTools: true,
  supportsImages: false,
  supportsAttachments: false,
};

const PRICING_FIELDS = ["input", "output", "cache_read", "cache_write"] as const;

function isSameField(left: ProviderModelMetadata, right: ProviderModelMetadata, field: ModelField) {
  return field === "pricing"
    ? PRICING_FIELDS.every((key) => left.pricing?.[key] === right.pricing?.[key])
    : left[field] === right[field];
}

function getEditedFields(model: ProviderModelMetadata): ModelField[] {
  const defaults: Partial<ProviderModelMetadata> = DISCOVERY_DEFAULTS;
  return (
    model.editedFields ??
    MODEL_FIELDS.filter((field) => model[field] !== undefined && model[field] !== defaults[field])
  );
}

function pickFields(model: ProviderModelMetadata, fields: readonly ModelField[]) {
  return Object.fromEntries(fields.map((field) => [field, model[field]]));
}

export function markEditedFields(
  previous: ProviderModelMetadata,
  next: ProviderModelMetadata,
): ProviderModelMetadata {
  const editedFields = new Set(getEditedFields(previous));
  for (const field of MODEL_FIELDS) {
    if (!isSameField(previous, next, field)) editedFields.add(field);
  }
  return { ...next, editedFields: [...editedFields] };
}

export function markAddedByUser(model: ProviderModelMetadata): ProviderModelMetadata {
  return { ...model, editedFields: MODEL_FIELDS.filter((field) => model[field] !== undefined) };
}

export function isSameModelMetadata(left: ProviderModelMetadata, right: ProviderModelMetadata) {
  return MODEL_FIELDS.every((field) => isSameField(left, right, field));
}

export function mergeModelOverride(
  builtInModel: ProviderModelMetadata,
  override: ProviderModelMetadata,
): ProviderModelMetadata {
  const merged = normalizeProviderModelMetadata(mergeModelFields(override, builtInModel));
  const editedFields =
    override.editedFields ??
    MODEL_FIELDS.filter((field) => !isSameField(builtInModel, merged, field));

  return { ...builtInModel, ...pickFields(override, editedFields), editedFields };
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
    pricing: model.pricing,
    editedFields: [],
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
    pricing: model.pricing,
    editedFields: Array.isArray(model.editedFields)
      ? MODEL_FIELDS.filter((field) => model.editedFields?.includes(field))
      : undefined,
  };
}

export function getBuiltInProviderModels(providerId: string, modelDirectoryData: ModelListData) {
  return Object.values(modelDirectoryData[providerId]?.models ?? {}).map(
    mapDirectoryModelToMetadata,
  );
}

export type UpdateModels = (models: ProviderModelMetadata[]) => ProviderModelMetadata[];

export function mergeModelFields(
  preferred: DiscoveredModel,
  fallback: Partial<DiscoveredModel> | undefined,
): DiscoveredModel {
  return Object.fromEntries(
    (["id", ...MODEL_FIELDS] as const).map((field) => [
      field,
      preferred[field] ?? fallback?.[field],
    ]),
  ) as unknown as DiscoveredModel;
}

function mergeDiscoveredModel(
  existing: ProviderModelMetadata | undefined,
  discovered: DiscoveredModel,
): ProviderModelMetadata {
  if (!existing) {
    return normalizeProviderModelMetadata({
      ...mergeModelFields(mergeModelFields(discovered, discovered.guess), DISCOVERY_DEFAULTS),
      editedFields: [],
    });
  }

  const editedFields = getEditedFields(existing);
  const merged = normalizeProviderModelMetadata({
    ...mergeModelFields(mergeModelFields(discovered, existing), discovered.guess),
    ...pickFields(existing, editedFields),
    editedFields,
  });

  return existing.editedFields && isSameModelMetadata(existing, merged) ? existing : merged;
}

export function mergeDiscoveredModels(
  existingModels: ProviderModelMetadata[],
  discoveredModels: DiscoveredModel[],
  excludedIds: ReadonlySet<string>,
) {
  const existingById = new Map(existingModels.map((model) => [model.id, model]));
  const merged = discoveredModels
    .filter((model) => !excludedIds.has(model.id))
    .map((model) => mergeDiscoveredModel(existingById.get(model.id), model));
  const mergedIds = new Set(merged.map((model) => model.id));

  return [...merged, ...existingModels.filter((model) => !mergedIds.has(model.id))];
}

export function haveModelsChanged(
  previous: ProviderModelMetadata[],
  next: ProviderModelMetadata[],
) {
  return next.length !== previous.length || next.some((model, index) => model !== previous[index]);
}
