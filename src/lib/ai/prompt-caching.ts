import type { AnthropicLanguageModelOptions } from "@ai-sdk/anthropic";
import type { GatewayProviderOptions } from "@ai-sdk/gateway";
import type { streamText } from "ai";

type ProviderOptions = Parameters<typeof streamText>[0]["providerOptions"];

const CLAUDE_CACHE_OPTIONS: { pattern: RegExp; providerOptions: ProviderOptions }[] = [
  {
    pattern: /^anthropic-/,
    providerOptions: {
      anthropic: { cacheControl: { type: "ephemeral" } } satisfies AnthropicLanguageModelOptions,
    },
  },
  {
    pattern: /^openrouter-~?anthropic\//,
    providerOptions: { openrouter: { cacheControl: { type: "ephemeral" } } },
  },
  {
    pattern: /^vercel-anthropic\//,
    providerOptions: { gateway: { caching: "auto" } satisfies GatewayProviderOptions },
  },
];

export function getPromptCachingOptions(chatModelId: string | null | undefined): ProviderOptions {
  if (!chatModelId) return undefined;
  return CLAUDE_CACHE_OPTIONS.find(({ pattern }) => pattern.test(chatModelId))?.providerOptions;
}
