import {
  IconDownload,
  IconKey,
  IconNetwork,
  IconPlayerPlay,
  IconServer,
  IconSparkles,
  IconTerminal2,
  IconToggleRight,
  IconWorld,
  type Icon,
} from "@tabler/icons-react";

import type { ModelListData } from "@/lib/ai/models/model-list";
import {
  APERTURE_PROVIDER_ID,
  LEMONADE_PROVIDER_ID,
  LLAMA_APP_PROVIDER_ID,
  LM_STUDIO_PROVIDER_ID,
  MESH_LLM_PROVIDER_ID,
  OLLAMA_PROVIDER_ID,
} from "@/lib/jotai/local-provider-atoms";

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
            ? `Turn on ${label} to use its ${info.modelCount} ${info.modelCount === 1 ? "model" : "models"}.`
            : `Turn on ${label} to use its models.`,
      },
    ],
    link: info.website ? { url: info.website, label: getHostname(info.website) } : undefined,
  };
}

const AUTO_DISCOVERY_STEP: ProviderGuideStep = {
  icon: IconSparkles,
  text: "Turn it on, and AgentOne will find its models automatically.",
};

export const SELF_HOSTED_PROVIDER_GUIDES: Record<string, ProviderGuide> = {
  [APERTURE_PROVIDER_ID]: {
    steps: [
      {
        icon: IconNetwork,
        text: "Aperture is Tailscale's AI gateway. Connect this device to the Tailscale network your gateway runs on.",
      },
      {
        icon: IconServer,
        text: "AgentOne uses http://ai/v1 by default. Change the Base URL if your gateway has another name.",
      },
      AUTO_DISCOVERY_STEP,
    ],
    link: { url: "https://tailscale.com/docs/aperture", label: "Aperture docs" },
  },
  [LEMONADE_PROVIDER_ID]: {
    steps: [
      { icon: IconDownload, text: "Install Lemonade Server and start it." },
      { icon: IconDownload, text: "Download a model from Lemonade's model manager." },
      AUTO_DISCOVERY_STEP,
    ],
    link: { url: "https://lemonade-server.ai/docs/", label: "Lemonade docs" },
  },
  [LLAMA_APP_PROVIDER_ID]: {
    steps: [
      { icon: IconDownload, text: "Install the Llama app and open it." },
      { icon: IconDownload, text: "Download a model in Llama." },
      AUTO_DISCOVERY_STEP,
    ],
    link: { url: "https://github.com/ggml-org/Llama-macOS", label: "Llama on GitHub" },
  },
  [LM_STUDIO_PROVIDER_ID]: {
    steps: [
      { icon: IconDownload, text: "Install LM Studio and download a model." },
      { icon: IconPlayerPlay, text: "Start the local server from LM Studio's Developer tab." },
      AUTO_DISCOVERY_STEP,
    ],
    link: { url: "https://lmstudio.ai/docs/developer", label: "LM Studio docs" },
  },
  [MESH_LLM_PROVIDER_ID]: {
    steps: [
      { icon: IconDownload, text: "Install Mesh LLM." },
      { icon: IconTerminal2, text: "Run mesh-llm serve --auto to start serving models." },
      AUTO_DISCOVERY_STEP,
    ],
    link: { url: "https://github.com/Mesh-LLM/mesh-llm", label: "Mesh LLM on GitHub" },
  },
  [OLLAMA_PROVIDER_ID]: {
    steps: [
      { icon: IconDownload, text: "Install Ollama and open it." },
      {
        icon: IconTerminal2,
        text: "Download a model, for example by running ollama pull gpt-oss.",
      },
      AUTO_DISCOVERY_STEP,
    ],
    link: { url: "https://docs.ollama.com", label: "Ollama docs" },
  },
};
