import type { ProviderModelMetadata } from "@/lib/ai/providers/provider-models";

export const LIMIT_FIELDS = [
  {
    key: "contextWindow",
    label: "Context Window",
    placeholder: "e.g. 200000",
    description: "How many tokens fit in one chat.",
  },
  {
    key: "maxOutputTokens",
    label: "Max Output Tokens",
    placeholder: "e.g. 8192",
    description: "For your reference only.",
  },
] as const;

export const PRICE_FIELDS = [
  { key: "input", label: "Input", placeholder: "Unknown" },
  { key: "output", label: "Output", placeholder: "Unknown" },
  { key: "cache_read", label: "Cached Input", placeholder: "Same as input" },
  { key: "cache_write", label: "Cache Write", placeholder: "Same as input" },
] as const;

export const SUPPORT_FIELDS = [
  { key: "supportsText", label: "Supports Text" },
  { key: "supportsTools", label: "Supports Tools" },
  { key: "supportsReasoning", label: "Supports Reasoning" },
  { key: "supportsImageInput", label: "Supports Image Input" },
  { key: "supportsImages", label: "Supports Image Output" },
  { key: "supportsAttachments", label: "Supports Attachments" },
] as const;

type LimitKey = (typeof LIMIT_FIELDS)[number]["key"];
type PriceKey = (typeof PRICE_FIELDS)[number]["key"];
type SupportKey = (typeof SUPPORT_FIELDS)[number]["key"];

export type ModelDraft = { name: string } & Record<LimitKey | PriceKey, string> &
  Record<SupportKey, boolean>;

export function toModelDraft(model: Omit<ProviderModelMetadata, "id">): ModelDraft {
  return {
    name: model.name ?? "",
    contextWindow: model.contextWindow?.toString() ?? "",
    maxOutputTokens: model.maxOutputTokens?.toString() ?? "",
    input: model.pricing?.input?.toString() ?? "",
    output: model.pricing?.output?.toString() ?? "",
    cache_read: model.pricing?.cache_read?.toString() ?? "",
    cache_write: model.pricing?.cache_write?.toString() ?? "",
    supportsText: model.supportsText,
    supportsTools: model.supportsTools,
    supportsReasoning: model.supportsReasoning ?? false,
    supportsImageInput: model.supportsImageInput ?? false,
    supportsImages: model.supportsImages,
    supportsAttachments: model.supportsAttachments ?? false,
  };
}

export const NEW_MODEL_DRAFT = toModelDraft({
  supportsText: true,
  supportsTools: true,
  supportsImages: false,
});

export function parseOptionalNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function parseLimit(value: string) {
  const parsed = parseOptionalNumber(value);
  return parsed ? Math.floor(parsed) : parsed;
}

export function parseModelDraft(
  draft: ModelDraft,
  model?: ProviderModelMetadata,
): Omit<ProviderModelMetadata, "id"> | null {
  const contextWindow = parseLimit(draft.contextWindow);
  const maxOutputTokens = parseLimit(draft.maxOutputTokens);
  const input = parseOptionalNumber(draft.input);
  const output = parseOptionalNumber(draft.output);
  const cache_read = parseOptionalNumber(draft.cache_read);
  const cache_write = parseOptionalNumber(draft.cache_write);

  if (
    contextWindow === null ||
    maxOutputTokens === null ||
    input === null ||
    output === null ||
    cache_read === null ||
    cache_write === null
  ) {
    return null;
  }

  const hasPricing = [input, output, cache_read, cache_write].some((price) => price !== undefined);
  const parseSupport = (key: SupportKey) =>
    draft[key] || model?.[key] !== undefined ? draft[key] : undefined;

  return {
    name: draft.name.trim() || undefined,
    contextWindow,
    maxOutputTokens,
    pricing: hasPricing ? { ...model?.pricing, input, output, cache_read, cache_write } : undefined,
    supportsText: draft.supportsText,
    supportsTools: draft.supportsTools,
    supportsReasoning: parseSupport("supportsReasoning"),
    supportsImageInput: parseSupport("supportsImageInput"),
    supportsImages: draft.supportsImages,
    supportsAttachments: parseSupport("supportsAttachments"),
  };
}
