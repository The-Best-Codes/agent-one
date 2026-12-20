import { useAtomValue } from "jotai";
import { useEffect } from "react";

import { modelListStartupCompleteAtom } from "@/lib/ai/models/model-list";
import { discoverModelsOnStartup } from "@/lib/jotai/providers-atoms";

export function ProviderStartupSync() {
  const isModelListReady = useAtomValue(modelListStartupCompleteAtom);

  useEffect(() => {
    void discoverModelsOnStartup(["self-hosted", "custom"]);
  }, []);

  useEffect(() => {
    if (isModelListReady) {
      void discoverModelsOnStartup(["built-in"]);
    }
  }, [isModelListReady]);

  return null;
}
