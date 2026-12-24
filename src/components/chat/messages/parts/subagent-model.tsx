import { IconBrain } from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { useModelCatalog } from "@/hooks/ai/use-model-catalog";

export function SubagentModel({ modelId }: { modelId: string }) {
  const { getModelById } = useModelCatalog();

  return (
    <Badge variant="outline" className="max-w-full">
      <IconBrain data-icon="inline-start" className="shrink-0" role="img" aria-label="Model" />
      <span className="truncate">{getModelById(modelId)?.name ?? modelId}</span>
    </Badge>
  );
}
