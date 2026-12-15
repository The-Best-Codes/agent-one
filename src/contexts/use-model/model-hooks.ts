import { useCallback, useContext, useLayoutEffect, useRef } from "react";

import type { ModelConfig } from "@/hooks/ai/use-model-catalog";

import { type ModelContextType } from "./model-context";
import { ModelContext } from "./model-contexts";

export const useModel = (): ModelContextType => {
  const context = useContext(ModelContext);
  if (context === undefined) {
    throw new Error("useModel must be used within a ModelProvider");
  }
  return context;
};

export const useUpdateModelConfig = () => {
  const { currentModelConfig, setModelConfig } = useModel();
  const configRef = useRef(currentModelConfig);
  useLayoutEffect(() => {
    configRef.current = currentModelConfig;
  }, [currentModelConfig]);

  return useCallback(
    (patch: Partial<ModelConfig>) => {
      const next = { ...configRef.current, ...patch };
      configRef.current = next;
      setModelConfig(next);
    },
    [setModelConfig],
  );
};
