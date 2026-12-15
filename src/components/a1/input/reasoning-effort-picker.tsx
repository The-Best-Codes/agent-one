import { IconBrain } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useModel, useUpdateModelConfig } from "@/contexts/use-model/model-hooks";
import { getReasoningEffort, type ReasoningEffort } from "@/hooks/ai/use-model-catalog";

const DEFAULT_EFFORT = "default";

const REASONING_EFFORT_OPTIONS: { value: ReasoningEffort; label: string }[] = [
  { value: "none", label: "None" },
  { value: "minimal", label: "Minimal" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "xhigh", label: "Extra high" },
  { value: "max", label: "Max" },
];

export const ReasoningEffortPicker = ({ disabled = false }: { disabled?: boolean }) => {
  const { currentModelConfig } = useModel();
  const updateModelConfig = useUpdateModelConfig();
  const reasoningEffort = getReasoningEffort(currentModelConfig);
  const selected = REASONING_EFFORT_OPTIONS.find((option) => option.value === reasoningEffort);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          disabled={disabled}
          aria-label={`Reasoning effort: ${selected?.label ?? "Default"}`}
          className="text-muted-foreground shrink-0 px-1.5"
        >
          <IconBrain data-icon="inline-start" />
          {selected?.label ?? "Effort"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Reasoning effort</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={reasoningEffort ?? DEFAULT_EFFORT}
            onValueChange={(value) =>
              updateModelConfig({
                reasoningEffort: REASONING_EFFORT_OPTIONS.find((option) => option.value === value)
                  ?.value,
              })
            }
          >
            <DropdownMenuRadioItem value={DEFAULT_EFFORT}>Default</DropdownMenuRadioItem>
            <DropdownMenuSeparator />
            {REASONING_EFFORT_OPTIONS.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                {option.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
