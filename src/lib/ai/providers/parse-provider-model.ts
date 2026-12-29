import type { ModelPricing } from "@/lib/ai/models/model-list";
import type { DiscoveredModel } from "@/lib/ai/providers/provider-models";

type JsonObject = Record<string, unknown>;
type ModelEntry = [key: string, value: unknown];

const MAX_DEPTH = 3;
const TOKENS_PER_MILLION = 1_000_000;
const MAX_PRICE_PER_TOKEN = 0.001;
const MAX_PRICE_PER_MILLION = 1000;

const SKIPPED_OBJECTS = /price|pricing|cost|parameter|schema|endpoint|image|video|audio/;
const UNSUPPORTED_PRICE_UNIT =
  /micro|nano|ndollar|cent|credit|€|image|character|second|minute|request|1k|thousand/i;
const NON_CHAT_TYPE =
  /embed|rerank|moderation|image|video|audio|speech|transcribe|transcription|tts|ocr/i;

const CONTEXT_KEYS = [
  "context_length",
  "context_window",
  "context_window_tokens",
  "context_tokens",
  "context_size",
  "max_context_length",
  "max_context_tokens",
  "max_context_window_tokens",
  "max_model_len",
  "available_context_tokens",
  "n_ctx",
  "n_ctx_train",
  "max_input_tokens",
  "input_token_limit",
];
const OUTPUT_KEYS = [
  "max_output_tokens",
  "max_completion_tokens",
  "max_output_length",
  "max_output",
  "output_token_limit",
];

const TOOL_KEYS = [
  "supports_tools",
  "supports_tool_calls",
  "supports_tool_calling",
  "supports_function_calling",
  "tool_call",
  "tool_calls",
  "tool_calling",
  "tool_use",
  "tools",
  "function_calling",
  "function_call",
];
const REASONING_KEYS = [
  "supports_reasoning",
  "supports_thinking",
  "is_reasoning",
  "reasoning",
  "thinking",
];
const VISION_KEYS = ["supports_vision", "has_vision", "vision", "image_input"];

const PRICE_KEYS = {
  input: [
    "prompt",
    "input",
    "input_per_million",
    "input_per_1m",
    "input_per_mtok_usd",
    "input_cost_per_token",
  ],
  output: [
    "completion",
    "output",
    "output_per_million",
    "output_per_1m",
    "output_per_mtok_usd",
    "output_cost_per_token",
  ],
  cache_read: [
    "input_cache_read",
    "input_cache_reads",
    "cache_read",
    "cached_input",
    "cache_read_per_million",
    "cached_input_per_million",
    "cached_input_per_1m",
    "cached_input_per_mtok_usd",
    "cache_read_input_token_cost",
  ],
  cache_write: [
    "input_cache_write",
    "input_cache_writes",
    "cache_write",
    "cache_write_per_million",
    "cache_write_per_mtok_usd",
    "cache_creation_input_token_cost",
  ],
};

export function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeKey(key: string) {
  return key.replaceAll("_", "").toLowerCase();
}

function collectEntries(model: JsonObject) {
  const entries: ModelEntry[] = [];
  let level = [model];

  for (let depth = 0; depth <= MAX_DEPTH && level.length > 0; depth++) {
    const nextLevel: JsonObject[] = [];
    for (const [rawKey, value] of level.flatMap((object) => Object.entries(object))) {
      const key = normalizeKey(rawKey);
      entries.push([key, value]);
      if (isJsonObject(value) && !SKIPPED_OBJECTS.test(key)) nextLevel.push(value);
    }
    level = nextLevel;
  }

  return entries;
}

function findValue<T>(
  entries: ModelEntry[],
  keys: string[],
  parse: (value: unknown) => T | undefined,
): T | undefined {
  for (const key of keys.map(normalizeKey)) {
    for (const [entryKey, value] of entries) {
      const parsed = entryKey === key ? parse(value) : undefined;
      if (parsed !== undefined) return parsed;
    }
  }
  return undefined;
}

function toNumber(value: unknown) {
  const number = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof number === "number" && Number.isFinite(number) && number >= 0 ? number : undefined;
}

function toTokenLimit(value: unknown) {
  const number = toNumber(value);
  return number && Number.isInteger(number) ? number : undefined;
}

function toText(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function toObject(value: unknown) {
  return isJsonObject(value) ? value : undefined;
}

function toSupported(value: unknown) {
  if (typeof value === "boolean") return value;
  if (!isJsonObject(value)) return undefined;
  return typeof value.supported === "boolean" ? value.supported : undefined;
}

function toTags(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  return value
    .map((item) => toText(isJsonObject(item) ? (item.type ?? item.name) : item)?.toLowerCase())
    .filter((item) => item !== undefined);
}

function parseModalities(entries: ModelEntry[], direction: "input" | "output") {
  const modalities = findValue(entries, ["modalities"], toObject);
  const [input, output] = findValue(entries, ["modality"], toText)?.toLowerCase().split("->") ?? [];
  const described = output && (direction === "input" ? input : output);

  return (
    findValue(entries, [`${direction}_modalities`], toTags) ??
    toTags(modalities?.[direction]) ??
    (described ? described.split("+") : undefined)
  );
}

function parsePricing(model: JsonObject, entries: ModelEntry[]): ModelPricing | undefined {
  const source = findValue(entries, ["pricing", "cost"], toObject) ?? model;
  const prices = Object.entries(source).map(([key, value]): ModelEntry => [
    normalizeKey(key),
    value,
  ]);
  const currency = findValue(prices, ["currency"], toText) ?? "USD";
  const unit = findValue(prices, ["unit"], toText) ?? "";
  if (currency.toUpperCase() !== "USD" || UNSUPPORTED_PRICE_UNIT.test(unit)) return undefined;

  const input = findValue(prices, PRICE_KEYS.input, toNumber);
  const output = findValue(prices, PRICE_KEYS.output, toNumber);
  if (input === undefined || output === undefined) return undefined;

  const highest = Math.max(input, output);
  if (highest > MAX_PRICE_PER_MILLION) return undefined;

  const scale = highest < MAX_PRICE_PER_TOKEN ? TOKENS_PER_MILLION : 1;
  const toPrice = (value: number | undefined) =>
    value === undefined ? undefined : Number((value * scale).toPrecision(12));

  return {
    input: toPrice(input),
    output: toPrice(output),
    cache_read: toPrice(findValue(prices, PRICE_KEYS.cache_read, toNumber)),
    cache_write: toPrice(findValue(prices, PRICE_KEYS.cache_write, toNumber)),
  };
}

export function parseProviderModel(id: string, model: JsonObject): DiscoveredModel {
  const entries = collectEntries(model);
  const input = parseModalities(entries, "input");
  const output = parseModalities(entries, "output");
  const type = findValue(entries, ["type", "mode", "model_type"], toText);

  const supportedTags = ["supported_parameters", "supported_features"].flatMap(
    (key) => findValue(entries, [key], toTags) ?? [],
  );
  const tags = ["capabilities", "features", "tags"].flatMap(
    (key) => findValue(entries, [key], toTags) ?? [],
  );
  const hasTag = (pattern: RegExp) => {
    if ([...supportedTags, ...tags].some((tag) => pattern.test(tag))) return true;
    return supportedTags.length > 0 ? false : undefined;
  };

  return {
    id,
    name: findValue(entries, ["display_name", "name"], toText),
    supportsText:
      output?.includes("text") ?? (type && NON_CHAT_TYPE.test(type) ? false : undefined),
    supportsTools:
      findValue(entries, TOOL_KEYS, toSupported) ??
      hasTag(/^(tools?|tool_choice|tool[-_]?(call(ing|s)?|use)|function[-_]?call(ing)?)$/),
    supportsImages: output?.includes("image"),
    supportsImageInput:
      input?.includes("image") ??
      findValue(entries, VISION_KEYS, toSupported) ??
      (tags.some((tag) => /^(vision|image[-_]input)$/.test(tag)) || undefined),
    supportsAttachments: input?.some((modality) => modality === "file" || modality === "pdf"),
    supportsReasoning:
      findValue(entries, REASONING_KEYS, toSupported) ??
      (isJsonObject(model.reasoning) ||
        hasTag(/^(reasoning|reasoning_effort|include_reasoning|thinking)$/)),
    contextWindow: findValue(entries, CONTEXT_KEYS, toTokenLimit),
    maxOutputTokens: findValue(entries, OUTPUT_KEYS, toTokenLimit),
    pricing: parsePricing(model, entries),
  };
}
