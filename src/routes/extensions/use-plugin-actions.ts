import { useAtom, useSetAtom } from "jotai";
import { useCallback } from "react";

import { stopMcpServer } from "@/lib/ai/tools/mcp";
import { setMcpOAuthClient } from "@/lib/ai/tools/mcp/oauth";
import { keepEditedValues } from "@/lib/extensions/install";
import { commitPlugin, type PluginPackage, removePluginFiles } from "@/lib/extensions/plugins";
import { formatCount } from "@/lib/intl";
import { type McpAuthState, type McpServerLoadState, mcpServersAtom } from "@/lib/jotai/mcp-atoms";
import { type InstalledPlugin, installedPluginsAtom } from "@/lib/jotai/plugin-atoms";
import { getLogger } from "@/lib/logger";
import type { McpServerConfig } from "@/lib/settings/types";

import { getServerStatus, type ServerStatus } from "./model";
import { useExtensionActions } from "./use-extension-actions";

const logger = getLogger(import.meta.url);

export function getPluginContents(skillCount: number, serverCount: number): string {
  return (
    [
      skillCount > 0 && formatCount(skillCount, { one: "skill", other: "skills" }),
      serverCount > 0 && formatCount(serverCount, { one: "extension", other: "extensions" }),
    ]
      .filter(Boolean)
      .join(", ") || "Nothing AgentOne can use"
  );
}

export function getPluginStatus(
  plugin: InstalledPlugin,
  servers: McpServerConfig[],
  loadStates: Record<string, McpServerLoadState>,
  authStates: Record<string, McpAuthState>,
): ServerStatus {
  const owned = servers.filter((server) => server.pluginName === plugin.name);
  const contents = getPluginContents(plugin.skills.length, owned.length);
  if (!plugin.enabled) {
    return { tone: "off", label: "Off", description: `Turn this plugin on to use it: ${contents}` };
  }
  const statuses = owned
    .filter((server) => server.enabled)
    .map((server) => getServerStatus(loadStates[server.id], authStates[server.id], true));
  const problem = (["error", "warn", "loading"] as const)
    .map((tone) => statuses.find((status) => status.tone === tone))
    .find(Boolean);
  return problem ?? { tone: "ok", label: contents, description: contents };
}

export function usePluginActions() {
  const [plugins, setPlugins] = useAtom(installedPluginsAtom);
  const setServers = useSetAtom(mcpServersAtom);
  const { servers, removeServers, restartServer } = useExtensionActions();

  const togglePlugin = useCallback(
    (name: string, enabled: boolean) => {
      setPlugins((previous) =>
        previous.map((plugin) => (plugin.name === name ? { ...plugin, enabled } : plugin)),
      );
      setServers((previous) =>
        previous.map((server) => (server.pluginName === name ? { ...server, enabled } : server)),
      );
    },
    [setPlugins, setServers],
  );

  const installPlugin = async (pluginPackage: PluginPackage) => {
    const { name } = pluginPackage.plugin;
    const enabled = plugins.find((plugin) => plugin.name === name)?.enabled ?? true;
    const oldServers = servers.filter((server) => server.pluginName === name);
    const restartOldServers = () => {
      for (const server of oldServers) if (server.enabled) restartServer(server.id);
    };
    await Promise.all(oldServers.map((server) => stopMcpServer(server.id)));
    const installed = await commitPlugin(pluginPackage).catch((error: unknown) => {
      restartOldServers();
      throw error;
    });

    setPlugins((previous) => [
      { ...installed.plugin, enabled },
      ...previous.filter((plugin) => plugin.name !== name),
    ]);
    setServers((previous) => [
      ...installed.servers.map((server) => {
        const existing = previous.find((item) => item.id === server.id);
        if (!existing) return { ...server, enabled };
        return {
          ...server,
          name: existing.name,
          enabled: existing.enabled,
          timeoutMs: existing.timeoutMs,
          requiresApproval: existing.requiresApproval,
          toolApprovalOverrides: existing.toolApprovalOverrides,
          ...(existing.type === "stdio" && server.type === "stdio"
            ? { env: keepEditedValues(existing.env, existing.installValues, server.env) }
            : {}),
          ...(existing.type === "http" && server.type === "http" && existing.url === server.url
            ? {
                headers: keepEditedValues(existing.headers, existing.installValues, server.headers),
              }
            : {}),
        } as McpServerConfig;
      }),
      ...previous.filter((server) => server.pluginName !== name),
    ]);
    const kept = new Set(installed.servers.map((server) => server.id));
    for (const server of oldServers) {
      if (!kept.has(server.id)) void setMcpOAuthClient(server.id, "").catch(() => undefined);
    }
    restartOldServers();
  };

  const removePlugin = (name: string) => {
    const ids = servers.filter((server) => server.pluginName === name).map((server) => server.id);
    setPlugins((previous) => previous.filter((plugin) => plugin.name !== name));
    removeServers(ids);
    void Promise.all(ids.map((id) => stopMcpServer(id)))
      .then(() => removePluginFiles(name))
      .catch((error) => logger.warn("Failed to remove plugin files", error));
  };

  return { plugins, togglePlugin, installPlugin, removePlugin };
}
