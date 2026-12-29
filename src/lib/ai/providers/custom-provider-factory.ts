import { createOpenAI, type OpenAILanguageModelResponsesOptions } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { defaultSettingsMiddleware, wrapLanguageModel } from "ai";

import { providerFetch } from "@/lib/ai/providers/provider-fetch";
import type { CustomProvider } from "@/lib/jotai/custom-provider-atoms";

const rejectMissingBaseUrl: typeof providerFetch = async () => {
  throw new Error("This provider has no Base URL. Add one in Settings.");
};

function createResponsesProvider(provider: CustomProvider, apiKey: string) {
  const baseUrl = provider.baseUrl.trim();
  const openai = createOpenAI({
    name: provider.id,
    apiKey: apiKey || "not-required",
    baseURL: baseUrl || "/",
    fetch: baseUrl ? providerFetch : rejectMissingBaseUrl,
    headers: provider.headers,
  });

  return {
    languageModel: (modelId: string) =>
      wrapLanguageModel({
        model: openai.responses(modelId),
        middleware: defaultSettingsMiddleware({
          settings: {
            providerOptions: {
              openai: { store: false } satisfies OpenAILanguageModelResponsesOptions,
            },
          },
        }),
      }),
  };
}

export function createCustomProvider(provider: CustomProvider, apiKey: string) {
  if (provider.apiType === "responses") {
    return createResponsesProvider(provider, apiKey);
  }

  return createOpenAICompatible({
    name: provider.id,
    apiKey: apiKey || "not-required",
    baseURL: provider.baseUrl,
    fetch: providerFetch,
    headers: provider.headers,
    includeUsage: true,
  });
}
