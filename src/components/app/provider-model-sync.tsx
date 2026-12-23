import { useAtomValue } from "jotai";
import { useEffect } from "react";

import { modelListStartupCompleteAtom } from "@/lib/ai/models/model-list";
import { discoverModelsAutomatically } from "@/lib/jotai/providers-atoms";

const DISCOVERY_INTERVAL_MS = 4 * 60 * 60 * 1000;
const DISCOVERY_CHECK_INTERVAL_MS = 10 * 60 * 1000;

export function ProviderModelSync() {
  const isModelListReady = useAtomValue(modelListStartupCompleteAtom);

  useEffect(() => {
    void discoverModelsAutomatically(["self-hosted", "custom"]);
  }, []);

  useEffect(() => {
    if (!isModelListReady) {
      return;
    }

    void discoverModelsAutomatically(["built-in"]);
    let lastDiscovery = Date.now();

    const interval = setInterval(() => {
      if (Date.now() - lastDiscovery < DISCOVERY_INTERVAL_MS) {
        return;
      }

      lastDiscovery = Date.now();
      void discoverModelsAutomatically(["self-hosted", "custom", "built-in"]);
    }, DISCOVERY_CHECK_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [isModelListReady]);

  return null;
}
