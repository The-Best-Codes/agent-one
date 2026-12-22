import { IconBuilding } from "@tabler/icons-react";

import apertureLogo from "@/assets/provider-logos/aperture.svg";
import elevenLabsLogo from "@/assets/provider-logos/elevenlabs.svg";
import lemonadeLogo from "@/assets/provider-logos/lemonade.svg";
import llamaAppLogo from "@/assets/provider-logos/llama-app.svg";
import lmStudioLogo from "@/assets/provider-logos/lm-studio.svg";
import meshLlmLogo from "@/assets/provider-logos/mesh-llm.svg";
import ollamaLogo from "@/assets/provider-logos/ollama.svg";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  APERTURE_PROVIDER_ID,
  LEMONADE_PROVIDER_ID,
  LLAMA_APP_PROVIDER_ID,
  LM_STUDIO_PROVIDER_ID,
  MESH_LLM_PROVIDER_ID,
  OLLAMA_PROVIDER_ID,
} from "@/lib/jotai/local-provider-atoms";
import { cn } from "@/lib/utils";

const BUNDLED_PROVIDER_LOGOS: Record<string, string> = {
  [APERTURE_PROVIDER_ID]: apertureLogo,
  elevenlabs: elevenLabsLogo,
  [LEMONADE_PROVIDER_ID]: lemonadeLogo,
  [LLAMA_APP_PROVIDER_ID]: llamaAppLogo,
  [LM_STUDIO_PROVIDER_ID]: lmStudioLogo,
  [MESH_LLM_PROVIDER_ID]: meshLlmLogo,
  [OLLAMA_PROVIDER_ID]: ollamaLogo,
};

const getProviderLogoUrl = (providerId: string) =>
  BUNDLED_PROVIDER_LOGOS[providerId] ??
  `https://raw.githubusercontent.com/The-Best-Codes/ai-model-directory/refs/heads/main/data/providers/${providerId}/logo-raw-bg.svg`;

interface ProviderLogoProps {
  id: string;
  title: string;
  className?: string;
  imageClassName?: string;
  size?: "default" | "sm" | "lg";
}

export function ProviderLogo({
  id,
  title,
  className,
  imageClassName,
  size = "sm",
}: ProviderLogoProps) {
  return (
    <Avatar size={size} className={cn(className, "overflow-hidden")}>
      <AvatarImage
        src={getProviderLogoUrl(id)}
        alt=""
        className={cn("object-contain rounded-none", imageClassName)}
      />
      <AvatarFallback aria-label={title}>
        <IconBuilding className="size-4" />
      </AvatarFallback>
    </Avatar>
  );
}
