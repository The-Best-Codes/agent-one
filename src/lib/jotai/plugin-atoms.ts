import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

import { mcpServersAtom } from "./mcp-atoms";

export interface InstalledPlugin {
  name: string;
  displayName: string;
  description?: string;
  version?: string;
  author?: string;
  websiteUrl?: string;
  privacyPolicyUrl?: string;
  termsOfServiceUrl?: string;
  iconUrl?: string;
  root: string;
  enabled: boolean;
  skills: { name: string; description: string }[];
  issues: string[];
}

export const installedPluginsAtom = atomWithStorage<InstalledPlugin[]>(
  "agent-one-plugins",
  [],
  undefined,
  { getOnInit: true },
);

export const activeMcpServersAtom = atom((get) => {
  const disabledPlugins = new Set(
    get(installedPluginsAtom)
      .filter((plugin) => !plugin.enabled)
      .map((plugin) => plugin.name),
  );
  return get(mcpServersAtom).map((server) =>
    server.enabled && server.pluginName && disabledPlugins.has(server.pluginName)
      ? { ...server, enabled: false }
      : server,
  );
});
