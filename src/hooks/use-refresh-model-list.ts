import { useState } from "react";
import { toast } from "sonner";

import { updateModelList } from "@/lib/ai/models/model-list";

export function useRefreshModelList() {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = async () => {
    setIsRefreshing(true);
    const result = await updateModelList();
    setIsRefreshing(false);

    if (!result.ok) {
      toast.error("Couldn't refresh the model list", { description: result.error });
      return;
    }

    toast.success("Model list refreshed", {
      description: `${result.providerCount ?? 0} providers, ${result.modelCount ?? 0} models loaded.`,
    });
  };

  return { isRefreshing, refresh };
}
