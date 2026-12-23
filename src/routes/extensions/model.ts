import { atom } from "jotai";

import { formatCount } from "@/lib/intl";
import type { McpAuthState, McpServerLoadState } from "@/lib/jotai/mcp-atoms";
import type { McpServerType } from "@/lib/settings/types";

export type AddCustomChoice = McpServerType | "import" | "plugin-folder" | "plugin-file";

export const openExtensionIdAtom = atom<string | null>(null);

export const openPluginNameAtom = atom<string | null>(null);

export type ServerStatusTone = "ok" | "warn" | "error" | "off" | "loading";

export interface ServerStatus {
  tone: ServerStatusTone;
  label: string;
  description: string;
}

export function getServerStatus(
  state: McpServerLoadState | undefined,
  authState: McpAuthState,
  enabled: boolean,
): ServerStatus {
  if (!enabled) {
    return { tone: "off", label: "Off", description: "Turn this extension on to use its tools." };
  }
  if (state?.status === "error" && (authState === "logged-out" || authState === "supports-oauth")) {
    return {
      tone: "warn",
      label: "Sign in needed",
      description: "Sign in to your account to use this extension.",
    };
  }
  if (state?.status === "loaded") {
    return {
      tone: "ok",
      label: "Connected",
      description:
        state.toolCount === 0
          ? "No tools available"
          : `${formatCount(state.toolCount, { one: "tool", other: "tools" })} available`,
    };
  }
  if (state?.status === "error") {
    return {
      tone: "error",
      label: "Couldn't connect",
      description: state.error ?? "Unable to load tools.",
    };
  }
  return { tone: "loading", label: "Connecting", description: "Getting this extension ready." };
}

export function isOAuthAppIncomplete(clientId: string, clientSecret: string): boolean {
  return clientSecret.trim() !== "" && clientId.trim() === "";
}
