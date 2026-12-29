import { createOpenAI, type OpenAILanguageModelResponsesOptions } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { defaultSettingsMiddleware, wrapLanguageModel } from "ai";

import { providerFetch } from "@/lib/ai/providers/provider-fetch";
import type { CustomProvider } from "@/lib/jotai/custom-provider-atoms";

const rejectMissingBaseUrl: typeof providerFetch = async () => {
  throw new Error("This provider has no Base URL. Add one in Settings.");
};

function getConnection(provider: CustomProvider, apiKey: string) {
  const baseUrl = provider.baseUrl.trim();
  return {
    name: provider.id,
    apiKey: apiKey || "not-required",
    baseURL: baseUrl || "http://localhost",
    fetch: baseUrl ? providerFetch : rejectMissingBaseUrl,
    headers: provider.headers,
  };
}

type ProviderConnection = ReturnType<typeof getConnection>;

function createResponsesProvider(connection: ProviderConnection) {
  const openai = createOpenAI(connection);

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
  const connection = getConnection(provider, apiKey);
  return provider.apiType === "responses"
    ? createResponsesProvider(connection)
    : createOpenAICompatible({ ...connection, includeUsage: true });
}
