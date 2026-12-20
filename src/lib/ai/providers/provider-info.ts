import { IconKey, IconToggleRight, IconWorld, type Icon } from "@tabler/icons-react";

import type { ModelListData } from "@/lib/ai/models/model-list";
import { formatCount } from "@/lib/intl";

export interface ProviderGuideStep {
  icon: Icon;
  text: string;
}

export interface ProviderGuide {
  steps: ProviderGuideStep[];
  link?: { url: string; label: string };
}

export interface DirectoryProviderInfo {
  website?: string;
  apiBaseUrl?: string;
  npmPackage?: string;
  modelCount: number;
}

const PACKAGES_WITHOUT_OPENAI_MODEL_LIST = new Set([
  "@ai-sdk/amazon-bedrock",
  "@ai-sdk/anthropic",
  "@ai-sdk/azure",
  "@ai-sdk/cohere",
  "@ai-sdk/google",
  "@ai-sdk/google-vertex",
]);

function getString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function getDirectoryProviderInfo(
  providerId: string,
  modelDirectoryData: ModelListData,
): DirectoryProviderInfo {
  const record = modelDirectoryData[providerId];
  const aiSdk = record?.aiSdk as { npmPackage?: unknown } | undefined;

  return {
    website: getString(record?.website),
    apiBaseUrl: getString(record?.apiBaseUrl),
    npmPackage: getString(aiSdk?.npmPackage),
    modelCount: Object.keys(record?.models ?? {}).length,
  };
}

export function getBuiltInModelListUrl(info: DirectoryProviderInfo) {
  if (
    !info.apiBaseUrl ||
    (info.npmPackage && PACKAGES_WITHOUT_OPENAI_MODEL_LIST.has(info.npmPackage))
  ) {
    return undefined;
  }

  return info.apiBaseUrl;
}

function getHostname(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function getBuiltInProviderGuide(label: string, info: DirectoryProviderInfo): ProviderGuide {
  return {
    steps: [
      { icon: IconWorld, text: `Sign in to ${label} and create an API key.` },
      { icon: IconKey, text: "Paste the key on the next screen." },
      {
        icon: IconToggleRight,
        text:
          info.modelCount > 0
            ? `Turn on ${label} to use its ${formatCount(info.modelCount, { one: "model", other: "models" })}.`
            : `Turn on ${label} to use its models.`,
      },
    ],
    link: info.website ? { url: info.website, label: getHostname(info.website) } : undefined,
  };
}
