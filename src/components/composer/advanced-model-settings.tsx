import {
  IconAdjustmentsHorizontal,
  IconDice5,
  IconInfoCircle,
  IconMinus,
  IconPlus,
  IconRestore,
} from "@tabler/icons-react";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { useParams } from "react-router";

import {
  AdaptivePopover,
  AdaptivePopoverContent,
  AdaptivePopoverTrigger,
} from "@/components/ui/adaptive-popover";
import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { PopoverDescription, PopoverHeader, PopoverTitle } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { useModel, useUpdateModelConfig } from "@/contexts/model/model-hooks";
import {
  DEFAULT_TOOL_CALL_CONCURRENCY,
  getToolBehavior,
  type ModelConfig,
} from "@/hooks/ai/use-model-catalog";
import { cn } from "@/lib/utils";

const ADVANCED_KEYS = [
  "temperature",
  "topP",
  "topK",
  "frequencyPenalty",
  "presencePenalty",
  "seed",
  "maxTokens",
  "maxSteps",
  "toolCallConcurrency",
] as const satisfies readonly (keyof ModelConfig)[];

type AdvancedKey = (typeof ADVANCED_KEYS)[number];
type AdvancedConfig = Partial<Pick<ModelConfig, AdvancedKey>>;

const AGENT_ONE_KEYS: readonly AdvancedKey[] = ["maxSteps", "toolCallConcurrency"];

const getAvailableKeys = (isAgentOne: boolean): readonly AdvancedKey[] =>
  isAgentOne ? AGENT_ONE_KEYS : ADVANCED_KEYS;

const ConfigRow = ({
  id,
  label,
  tooltip,
  isSet,
  onReset,
  disabled,
  children,
}: {
  id: string;
  label: string;
  tooltip: ReactNode;
  isSet: boolean;
  onReset: () => void;
  disabled?: boolean;
  children: ReactNode;
}) => (
  <Field orientation="horizontal" data-disabled={disabled} className="h-7 gap-2">
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <FieldLabel htmlFor={id} className="truncate">
        {label}
      </FieldLabel>
      <AdaptiveTooltip>
        <AdaptiveTooltipTrigger asChild>
          <IconInfoCircle className="text-muted-foreground size-3.5 shrink-0 cursor-help" />
        </AdaptiveTooltipTrigger>
        <AdaptiveTooltipContent side="left" className="max-w-xs">
          {tooltip}
        </AdaptiveTooltipContent>
      </AdaptiveTooltip>
      {isSet && (
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={onReset}
          disabled={disabled}
          aria-label={`Reset ${label}`}
          title={`Reset ${label}`}
          className="ml-auto"
        >
          <IconRestore />
        </Button>
      )}
    </div>
    <div className="flex w-36 shrink-0 items-center">{children}</div>
  </Field>
);

const SliderField = ({
  id,
  label,
  tooltip,
  value,
  min,
  max,
  step,
  defaultPosition,
  onChange,
}: {
  id: string;
  label: string;
  tooltip: string;
  value: number | undefined;
  min: number;
  max: number;
  step: number;
  defaultPosition: number;
  onChange: (value: number | undefined) => void;
}) => {
  const [draggingValue, setDraggingValue] = useState<number | null>(null);
  const draggingRef = useRef<number | null>(null);
  const displayValue = draggingValue ?? value;
  const isSet = displayValue !== undefined;

  const setDragging = (next: number | null) => {
    draggingRef.current = next;
    setDraggingValue(next);
  };

  return (
    <ConfigRow
      id={id}
      label={label}
      tooltip={tooltip}
      isSet={isSet}
      onReset={() => onChange(undefined)}
    >
      <div className="flex w-full items-center gap-2">
        <Slider
          id={id}
          min={min}
          max={max}
          step={step}
          value={[displayValue ?? defaultPosition]}
          onValueChange={(values) => setDragging(values[0])}
          onValueCommit={(values) => {
            setDragging(null);
            onChange(values[0]);
          }}
          onPointerDown={() => {
            if (value === undefined) setDragging(defaultPosition);
          }}
          onPointerUp={() => {
            if (value === undefined && draggingRef.current !== null) {
              onChange(draggingRef.current);
              setDragging(null);
            }
          }}
          className={cn(
            "flex-1 cursor-pointer py-2",
            !isSet &&
              "**:data-[slot=slider-range]:invisible **:data-[slot=slider-thumb]:opacity-0 [&_[data-slot=slider-thumb]:focus-visible]:opacity-100",
          )}
          aria-label={label}
          aria-valuetext={isSet ? undefined : "Model default"}
        />
        <span
          className={cn(
            "w-8 text-right tabular-nums",
            isSet ? "text-foreground" : "text-muted-foreground",
          )}
          title={isSet ? undefined : "Model default"}
        >
          {isSet ? displayValue : "Auto"}
        </span>
      </div>
    </ConfigRow>
  );
};

function parseInteger(text: string): number | undefined {
  const parsed = parseInt(text, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

const useNumberText = (
  value: number | undefined,
  onChange: (value: number | undefined) => void,
) => {
  const [text, setText] = useState(value?.toString() ?? "");
  const [lastValue, setLastValue] = useState(value);

  if (lastValue !== value) {
    setLastValue(value);
    if (parseInteger(text) !== value) setText(value?.toString() ?? "");
  }

  const update = (next: string) => {
    setText(next);
    onChange(parseInteger(next));
  };

  const set = (next: number | undefined) => {
    setText(next?.toString() ?? "");
    onChange(next);
  };

  return { text, update, set };
};

const NumberField = ({
  id,
  label,
  tooltip,
  value,
  placeholder,
  suffix,
  min,
  max,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  tooltip: ReactNode;
  value: number | undefined;
  placeholder: string;
  suffix?: string;
  min?: number;
  max?: number;
  disabled?: boolean;
  onChange: (value: number | undefined) => void;
}) => {
  const { text, update, set } = useNumberText(value, onChange);

  return (
    <ConfigRow
      id={id}
      label={label}
      tooltip={tooltip}
      isSet={value !== undefined}
      onReset={() => set(undefined)}
      disabled={disabled}
    >
      <InputGroup className="h-7">
        <InputGroupInput
          id={id}
          type="number"
          inputMode="numeric"
          placeholder={placeholder}
          min={min}
          max={max}
          value={text}
          disabled={disabled}
          onChange={(event) => update(event.target.value)}
        />
        {suffix && (
          <InputGroupAddon align="inline-end">
            <InputGroupText>{suffix}</InputGroupText>
          </InputGroupAddon>
        )}
      </InputGroup>
    </ConfigRow>
  );
};

const StepperField = ({
  id,
  label,
  tooltip,
  value,
  placeholder,
  fallback,
  min,
  max,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  tooltip: ReactNode;
  value: number | undefined;
  placeholder: string;
  fallback: number;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (value: number | undefined) => void;
}) => {
  const { text, update, set } = useNumberText(value, onChange);
  const current = parseInteger(text);
  const clamp = (next: number) => Math.min(max, Math.max(min, next));

  return (
    <ConfigRow
      id={id}
      label={label}
      tooltip={tooltip}
      isSet={value !== undefined}
      onReset={() => set(undefined)}
      disabled={disabled}
    >
      <InputGroup className="h-7">
        <InputGroupAddon align="inline-start">
          <InputGroupButton
            size="icon-xs"
            aria-label={`Decrease ${label}`}
            disabled={disabled || (current ?? fallback) <= min}
            onClick={() => set(clamp((current ?? fallback) - 1))}
          >
            <IconMinus />
          </InputGroupButton>
        </InputGroupAddon>
        <InputGroupInput
          id={id}
          type="number"
          inputMode="numeric"
          placeholder={placeholder}
          min={min}
          max={max}
          value={text}
          disabled={disabled}
          onChange={(event) => update(event.target.value)}
          className="text-center"
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            aria-label={`Increase ${label}`}
            disabled={disabled || (current ?? fallback) >= max}
            onClick={() => set(clamp((current ?? fallback) + 1))}
          >
            <IconPlus />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </ConfigRow>
  );
};

const SeedField = ({
  value,
  onChange,
}: {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
}) => {
  const { text, update, set } = useNumberText(value, onChange);

  return (
    <ConfigRow
      id="seed"
      label="Seed"
      tooltip="Integer seed for random sampling. If set and supported by the model, calls will generate deterministic results. Leave empty for random behavior."
      isSet={value !== undefined}
      onReset={() => set(undefined)}
    >
      <InputGroup className="h-7">
        <InputGroupInput
          id="seed"
          type="number"
          inputMode="numeric"
          placeholder="Random"
          value={text}
          onChange={(event) => update(event.target.value)}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            aria-label="Pick a random seed"
            title="Pick a random seed"
            onClick={() => set(Math.floor(Math.random() * 2_147_483_647))}
          >
            <IconDice5 />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </ConfigRow>
  );
};

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <FieldSet className="gap-2">
    <FieldLegend variant="label" className="text-muted-foreground mb-0">
      {title}
    </FieldLegend>
    <FieldGroup className="gap-2">{children}</FieldGroup>
  </FieldSet>
);

const countModified = (config: AdvancedConfig, keys: readonly AdvancedKey[]) =>
  keys.filter((key) => config[key] !== undefined).length;

const AdvancedSettingsForm = ({
  chatId,
  isAgentOne,
  onClose,
}: {
  chatId: string | undefined;
  isAgentOne: boolean;
  onClose: () => void;
}) => {
  const { currentModelConfig } = useModel();
  const updateModelConfig = useUpdateModelConfig();
  const [draft, setDraft] = useState<AdvancedConfig>({});
  const values = { ...currentModelConfig, ...draft };
  const availableKeys = getAvailableKeys(isAgentOne);
  const toolsDisabled = getToolBehavior(currentModelConfig) === "disable";
  const hasChanges = ADVANCED_KEYS.some((key) => values[key] !== currentModelConfig[key]);

  const setters = useMemo(
    () =>
      Object.fromEntries(
        ADVANCED_KEYS.map((key) => [
          key,
          (value: number | undefined) =>
            setDraft((current) => ({
              ...current,
              [key]:
                key === "toolCallConcurrency" && (value === undefined || value < 1)
                  ? undefined
                  : value,
            })),
        ]),
      ) as Record<AdvancedKey, (value: number | undefined) => void>,
    [],
  );

  const resetAll = () => {
    setDraft(Object.fromEntries(availableKeys.map((key) => [key, undefined])));
  };

  const save = () => {
    updateModelConfig(draft);
    onClose();
  };

  return (
    <>
      <PopoverHeader className="flex-row items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <PopoverTitle>Advanced</PopoverTitle>
          <PopoverDescription>
            {chatId ? "Applies to this chat." : "Default for new chats."}
          </PopoverDescription>
        </div>
        <Button
          variant="destructive"
          size="xs"
          onClick={resetAll}
          disabled={countModified(values, availableKeys) === 0}
        >
          <IconRestore data-icon="inline-start" />
          Reset all
        </Button>
      </PopoverHeader>
      <ScrollArea viewportClassName="max-h-[min(28rem,calc(var(--radix-popover-content-available-height)-7.5rem))] [&>div]:block!">
        <FieldGroup className="gap-4">
          {!isAgentOne && (
            <Section title="Sampling">
              <SliderField
                id="temperature"
                label="Temperature"
                tooltip="Controls randomness in responses. Higher values (1.0-2.0) make output more creative and random, while lower values (0.0-1.0) make it more focused and deterministic."
                value={values.temperature}
                min={0}
                max={2}
                step={0.1}
                defaultPosition={1}
                onChange={setters.temperature}
              />
              <SliderField
                id="topP"
                label="Top P"
                tooltip="Nucleus sampling. Controls diversity by limiting token selection to a cumulative probability. Lower values (e.g., 0.1) make output more focused, higher values (e.g., 0.9) allow more variety. It's recommended to set either temperature or topP, but not both."
                value={values.topP}
                min={0}
                max={1}
                step={0.05}
                defaultPosition={1}
                onChange={setters.topP}
              />
              <NumberField
                id="topK"
                label="Top K"
                tooltip='Only sample from the top K options for each subsequent token. Used to remove "long tail" low probability responses. Recommended for advanced use cases only.'
                value={values.topK}
                placeholder="Default"
                min={1}
                onChange={setters.topK}
              />
              <SliderField
                id="frequencyPenalty"
                label="Frequency penalty"
                tooltip="Reduces the likelihood of the model repeatedly using the same words or phrases. Higher values (up to 2.0) discourage repetition more strongly."
                value={values.frequencyPenalty}
                min={0}
                max={2}
                step={0.1}
                defaultPosition={0}
                onChange={setters.frequencyPenalty}
              />
              <SliderField
                id="presencePenalty"
                label="Presence penalty"
                tooltip="Reduces the likelihood of the model repeating information already in the prompt. Higher values (up to 2.0) encourage the model to introduce new topics."
                value={values.presencePenalty}
                min={0}
                max={2}
                step={0.1}
                defaultPosition={0}
                onChange={setters.presencePenalty}
              />
              <SeedField value={values.seed} onChange={setters.seed} />
            </Section>
          )}
          <Section title="Limits">
            {!isAgentOne && (
              <NumberField
                id="maxTokens"
                label="Max output tokens"
                tooltip="Maximum number of tokens (words/sub-words) in the model response. Leave empty to use the model's default limit."
                value={values.maxTokens}
                placeholder="Default"
                suffix="tokens"
                min={1}
                onChange={setters.maxTokens}
              />
            )}
            <NumberField
              id="maxSteps"
              label="Max steps"
              tooltip="Maximum number of reasoning/tool steps in one response. Leave empty for no step limit."
              value={values.maxSteps}
              placeholder="No limit"
              suffix="steps"
              min={0}
              max={1000}
              disabled={toolsDisabled}
              onChange={setters.maxSteps}
            />
            <StepperField
              id="toolCallConcurrency"
              label="Parallel tool calls"
              tooltip={`How many tool calls from one step can run at the same time. At 1, they run one after another, so each call sees what the previous one did. Higher values are faster, but calls that change the same files may conflict. Leave empty for ${DEFAULT_TOOL_CALL_CONCURRENCY}.`}
              value={values.toolCallConcurrency}
              placeholder={`${DEFAULT_TOOL_CALL_CONCURRENCY}`}
              fallback={DEFAULT_TOOL_CALL_CONCURRENCY}
              min={1}
              max={100}
              disabled={toolsDisabled}
              onChange={setters.toolCallConcurrency}
            />
          </Section>
        </FieldGroup>
      </ScrollArea>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="sm" disabled={!hasChanges}>
              Save
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Change advanced settings?</AlertDialogTitle>
              <AlertDialogDescription>
                Some values can cause poor, cut off, or failed replies. The defaults work best for
                most chats.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={save}>
                Save
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </>
  );
};

export const AdvancedModelSettings = ({ disabled = false }: { disabled?: boolean }) => {
  const { currentModel, currentModelConfig } = useModel();
  const [open, setOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0);
  const { id: chatId } = useParams<{ id: string }>();

  const isAgentOne = currentModel?.providerId === "agent-one";
  const modifiedCount = countModified(currentModelConfig, getAvailableKeys(isAgentOne));

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) setOpenCount((count) => count + 1);
    setOpen(nextOpen);
  };

  return (
    <AdaptivePopover open={disabled ? false : open} onOpenChange={handleOpenChange}>
      <AdaptiveTooltip>
        <AdaptiveTooltipTrigger asChild>
          <AdaptivePopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Advanced model settings"
              className="text-muted-foreground relative"
              disabled={disabled}
            >
              <IconAdjustmentsHorizontal />
              {modifiedCount > 0 && (
                <span className="bg-primary absolute top-0.5 right-0.5 size-1.5 rounded-full" />
              )}
            </Button>
          </AdaptivePopoverTrigger>
        </AdaptiveTooltipTrigger>
        <AdaptiveTooltipContent>
          {modifiedCount > 0 ? `Advanced (${modifiedCount} changed)` : "Advanced model settings"}
        </AdaptiveTooltipContent>
      </AdaptiveTooltip>
      <AdaptivePopoverContent
        title="Advanced"
        align="end"
        side="top"
        className="w-88"
        mobileClassName="flex flex-col gap-3"
      >
        <AdvancedSettingsForm
          key={`${chatId ?? "new"}-${openCount}`}
          chatId={chatId}
          isAgentOne={isAgentOne}
          onClose={() => setOpen(false)}
        />
      </AdaptivePopoverContent>
    </AdaptivePopover>
  );
};
