import { type AnthropicLanguageModelOptions, createAnthropic } from "@ai-sdk/anthropic";
import { defaultSettingsMiddleware, wrapLanguageModel } from "ai";

import { providerFetch } from "@/lib/ai/providers/provider-fetch";

const BLOCK_BINDING_MODEL_PREFIXES = [
  "claude-fable-5-2",
  "claude-fable-5-1",
  "claude-opus-5-5",
  "claude-sonnet-5-5",
  "claude-haiku-5-5",
];

function supportsBlockBinding(modelId: string) {
  return BLOCK_BINDING_MODEL_PREFIXES.some((prefix) => modelId.startsWith(prefix));
}

export function createAnthropicFactory(baseURL?: string) {
  return (apiKey: string, headers?: Record<string, string>) => {
    const provider = createAnthropic({
      apiKey: apiKey || "unset",
      baseURL,
      fetch: providerFetch,
      headers,
    });

    return {
      languageModel: (modelId: string) => {
        const model = provider.languageModel(modelId);

        if (!supportsBlockBinding(modelId)) {
          return model;
        }

        return wrapLanguageModel({
          model,
          middleware: defaultSettingsMiddleware({
            settings: {
              providerOptions: {
                anthropic: {
                  thinking: {
                    type: "adaptive",
                    blockBinding: { prefixMismatchBehavior: "drop_block" },
                  },
                } satisfies AnthropicLanguageModelOptions,
              },
            },
          }),
        });
      },
    };
  };
}

export const getAnthropic = createAnthropicFactory();
