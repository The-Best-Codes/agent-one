import type { LanguageModel } from "ai";

import { providerFetch } from "@/lib/ai/providers/provider-fetch";

export type ProviderFactory = (
  apiKey: string,
  headers?: Record<string, string>,
) => { languageModel: (modelId: string) => LanguageModel };

interface NativeProviderSettings {
  apiKey: string;
  fetch: typeof providerFetch;
  headers?: Record<string, string>;
}

export function createNativeFactory(
  createProvider: (settings: NativeProviderSettings) => ReturnType<ProviderFactory>,
): ProviderFactory {
  return (apiKey, headers) =>
    createProvider({ apiKey: apiKey || "unset", fetch: providerFetch, headers });
}
