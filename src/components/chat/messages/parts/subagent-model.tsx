import { useModelCatalog } from "@/hooks/ai/use-model-catalog";

export function SubagentModel({ modelId }: { modelId: string }) {
  const { getModelById } = useModelCatalog();

  return (
    <div className="text-muted-foreground text-xs">
      {`Model: ${getModelById(modelId)?.name ?? modelId}`}
    </div>
  );
}
