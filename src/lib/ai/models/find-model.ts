import fuzzysort from "fuzzysort";

import type { ModelData } from "@/hooks/ai/use-model-catalog";

const MAX_SUGGESTED_MODELS = 20;

export function findAvailableModel(id: string, availableModels: ModelData[]): ModelData {
  const match = availableModels.find((model) => model.id === id);
  if (match) return match;

  const similar = fuzzysort
    .go(id, availableModels, { keys: ["id", "name"], limit: MAX_SUGGESTED_MODELS })
    .map((result) => result.obj.id);
  throw new Error(
    similar.length > 0
      ? `There's no available model with the ID "${id}". Similar models: ${similar.join(", ")}`
      : `No available model matches "${id}". Try a shorter name, or leave out model to use the default.`,
  );
}
