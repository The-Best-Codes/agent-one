import { IconRestore } from "@tabler/icons-react";

import { ModelSelector } from "@/components/composer/model-selector";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { useModelCatalog } from "@/hooks/ai/use-model-catalog";

export function ScheduledAgentModel({ modelId }: { modelId?: string | null }) {
  const { getModelById } = useModelCatalog();

  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-muted-foreground text-sm">Model</span>
      <span className="text-foreground text-sm wrap-break-word">
        {modelId ? (getModelById(modelId)?.name ?? modelId) : "Same as new chats"}
      </span>
    </div>
  );
}

export function ScheduledAgentModelField({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (modelId: string) => void;
  disabled: boolean;
}) {
  const { getChatModelById } = useModelCatalog();

  return (
    <Field>
      <FieldLabel htmlFor={`model-${id}`}>Model</FieldLabel>
      <div className="flex items-center gap-2">
        <ModelSelector
          id={`model-${id}`}
          value={value ? (getChatModelById(value) ?? null) : null}
          onValueChange={onChange}
          placeholder={value ? "Unavailable, using new chat model" : "Same as new chats"}
          className="min-w-0 flex-1"
          popoverClassName="w-64"
          align="start"
          disabled={disabled}
        />
        {value && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onChange("")}
            disabled={disabled}
            aria-label="Reset model to default"
          >
            <IconRestore />
          </Button>
        )}
      </div>
      <FieldDescription>
        Unless you pick one, runs use the model that's selected for new chats.
      </FieldDescription>
    </Field>
  );
}
