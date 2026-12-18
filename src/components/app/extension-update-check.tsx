import { getDefaultStore } from "jotai";
import { useEffect } from "react";

import {
  EXTENSION_UPDATE_CHECK_INTERVAL_MS,
  extensionLatestVersionsAtom,
  fetchExtensionLatestVersions,
} from "@/lib/extensions/updates";
import { mcpServersAtom } from "@/lib/jotai/mcp-atoms";
import { getLogger } from "@/lib/logger";

const store = getDefaultStore();
const logger = getLogger(import.meta.url);

export function ExtensionUpdateCheck() {
  useEffect(() => {
    let cancelled = false;

    async function check() {
      try {
        const latest = await fetchExtensionLatestVersions(store.get(mcpServersAtom));
        if (!cancelled) store.set(extensionLatestVersionsAtom, latest);
      } catch (error) {
        if (!cancelled) logger.warn("Failed to check for extension updates", error);
      }
    }

    void check();
    const interval = setInterval(() => void check(), EXTENSION_UPDATE_CHECK_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return null;
}
