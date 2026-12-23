import { fetch as tauriFetch } from "@tauri-apps/plugin-http";
import { atom } from "jotai";
import { z } from "zod";

import { AGENT_ONE_CLIENT_HEADERS } from "@/lib/ai/providers/agent-one-headers";
import { AGENT_ONE_WEBSITE_URL } from "@/lib/constants";
import type { McpServerConfig } from "@/lib/settings/types";

import { isMcpBundleServerId } from "./mcpb";
import { getInstalledExtensionMetadata } from "./metadata";

const VERSIONS_URL = `${AGENT_ONE_WEBSITE_URL}/api/extensions/versions`;
const VERSIONS_TIMEOUT_MS = 15000;
const MAX_IDS = 100;

export const EXTENSION_UPDATE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

const responseSchema = z.object({
  extensions: z.record(z.string(), z.object({ id: z.string(), version: z.string() })),
});

export type ExtensionLatestVersions = z.infer<typeof responseSchema>["extensions"];

export const extensionLatestVersionsAtom = atom<ExtensionLatestVersions>({});

function getInstalledVersion(server: McpServerConfig): string | undefined {
  if (isMcpBundleServerId(server.id) || server.pluginName) return undefined;
  return getInstalledExtensionMetadata(server)?.version || undefined;
}

export function getExtensionUpdate(
  server: McpServerConfig,
  latest: ExtensionLatestVersions,
): { id: string; version: string } | undefined {
  const installed = getInstalledVersion(server);
  const available = latest[server.id];
  return installed && available && available.version !== installed ? available : undefined;
}

export async function fetchExtensionLatestVersions(
  servers: McpServerConfig[],
): Promise<ExtensionLatestVersions> {
  const ids = servers
    .filter((server) => getInstalledVersion(server))
    .map((server) => server.id)
    .slice(0, MAX_IDS);
  if (!ids.length) return {};
  const response = await tauriFetch(VERSIONS_URL, {
    method: "POST",
    headers: { ...AGENT_ONE_CLIENT_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
    signal: AbortSignal.timeout(VERSIONS_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
  return responseSchema.parse(await response.json()).extensions;
}
