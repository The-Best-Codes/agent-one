import { z } from "zod";

import { AGENT_ONE_EXTENSIONS_URL } from "@/lib/constants";
import type { McpRegistryMetadata, McpServerConfig } from "@/lib/settings/types";

const metadataSchema = z.object({
  displayName: z.string(),
  description: z.string(),
  version: z.string(),
  websiteUrl: z.string().optional(),
  iconUrl: z.string().optional(),
  badges: z.array(z.string()),
  searchText: z.string(),
  transportTypes: z.array(z.enum(["stdio", "http"])),
  registryEntry: z.unknown().optional(),
  author: z.string().optional(),
  pageUrl: z.string().optional(),
  reviewed: z.boolean().optional(),
});

export function getInstalledExtensionMetadata(
  server: McpServerConfig,
): McpRegistryMetadata | undefined {
  const result = metadataSchema.safeParse(server.registryMetadata);
  return result.success ? result.data : undefined;
}

export function getExtensionSourceLabel(
  metadata: McpRegistryMetadata | undefined,
): string | undefined {
  if (!metadata) return "Custom";
  return metadata.reviewed ? undefined : "Community";
}

export function getValidWebsiteUrl(url: string | undefined): string | undefined {
  return url && /^https?:\/\//i.test(url) ? url : undefined;
}

export function getValidPageUrl(url: string | undefined): string | undefined {
  return url?.startsWith(`${AGENT_ONE_EXTENSIONS_URL}/`) ? url : undefined;
}

export function getExtensionCredits({
  author,
  version,
  previousVersion,
}: {
  author?: string;
  version?: string;
  previousVersion?: string;
}): string[] {
  return [
    author ? `By ${author}` : undefined,
    version && previousVersion && previousVersion !== version
      ? `Version ${previousVersion} → ${version}`
      : version
        ? `Version ${version}`
        : undefined,
  ].filter((line) => line !== undefined);
}
