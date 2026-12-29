import {
  IconArrowBackUp,
  IconCheck,
  IconCircleX,
  IconPlus,
  IconRobot,
  IconSettings,
  IconSparkles,
  IconDots,
  IconRefresh,
  IconTrash,
} from "@tabler/icons-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import fuzzysort from "fuzzysort";
import { memo, useEffect, useMemo, useRef, useState } from "react";

import { SearchInput } from "@/components/common/search-input";
import {
  type ModelDraft,
  NEW_MODEL_DRAFT,
  parseModelDraft,
  toModelDraft,
} from "@/components/settings/providers/model-draft";
import { ModelFormFields } from "@/components/settings/providers/model-form-fields";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { discoverModels } from "@/lib/ai/providers/discover-models";
import {
  getProviderModelName,
  haveModelsChanged,
  isSameModelMetadata,
  markAddedByUser,
  markEditedFields,
  mergeDiscoveredModels,
  mergeModelOverride,
  type ProviderModelMetadata,
  type UpdateModels,
} from "@/lib/ai/providers/provider-models";
import { collator } from "@/lib/intl";
import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

interface ProviderModelListProps {
  models: ProviderModelMetadata[];
  builtInModels?: ProviderModelMetadata[];
  providerId?: string;
  baseUrl?: string;
  apiKey: string;
  headers: Record<string, string>;
  autoFetchOnMount: boolean;
  emptyDescription: string;
  onChange: (updateModels: UpdateModels) => void;
  onAutoFetch?: (updateModels: UpdateModels) => void;
}

interface AddModelFormProps {
  existingIds: string[];
  builtInModels: ProviderModelMetadata[];
  onAdd: (model: ProviderModelMetadata) => void;
  onCancel: () => void;
}

interface AddModelDialogProps extends Omit<AddModelFormProps, "onCancel"> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ModelConfigDialogProps {
  model: ProviderModelMetadata;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (model: ProviderModelMetadata) => void;
}

type ModelSource = "built-in" | "overridden" | "custom";

interface DisplayModel {
  model: ProviderModelMetadata;
  source: ModelSource;
}

interface ModelRowProps {
  model: ProviderModelMetadata;
  source: ModelSource;
  showSourceBadge: boolean;
  onChange: (model: ProviderModelMetadata) => void;
  onDelete: (modelId: string) => void;
}

function AddModelForm({ existingIds, builtInModels, onAdd, onCancel }: AddModelFormProps) {
  const [id, setId] = useState("");
  const [edits, setEdits] = useState<Partial<ModelDraft>>({});

  const trimmedId = id.trim();
  const isDuplicate = existingIds.includes(trimmedId);
  const builtInModel = builtInModels.find((model) => model.id === trimmedId);
  const draft: ModelDraft = {
    ...(builtInModel ? toModelDraft(builtInModel) : NEW_MODEL_DRAFT),
    ...edits,
  };
  const details = parseModelDraft(draft, builtInModel);
  const isValid = trimmedId !== "" && !isDuplicate && details !== null;

  const handleDraftChange = (next: ModelDraft) => {
    const changes = Object.entries(next).filter(
      ([key, value]) => value !== draft[key as keyof ModelDraft],
    );
    setEdits((current) => ({ ...current, ...Object.fromEntries(changes) }));
  };

  const handleAdd = () => {
    if (isValid) {
      const model = { id: trimmedId, ...details };
      onAdd(builtInModel ? markEditedFields(builtInModel, model) : markAddedByUser(model));
    }
  };

  return (
    <>
      <div className="-mx-4 max-h-[60vh] overflow-y-auto px-4">
        <FieldGroup>
          <Field data-invalid={isDuplicate || undefined}>
            <FieldLabel htmlFor="new-model-id">Model ID</FieldLabel>
            <Input
              id="new-model-id"
              value={id}
              onChange={(event) => setId(event.target.value)}
              placeholder="e.g. gpt-5"
              aria-invalid={isDuplicate}
            />

            {isDuplicate ? (
              <FieldDescription className="text-destructive">
                Model ID already exists.
              </FieldDescription>
            ) : builtInModel ? (
              <FieldDescription>
                This matches a built-in model and will override its metadata.
              </FieldDescription>
            ) : (
              <FieldDescription>Use the provider's raw model identifier.</FieldDescription>
            )}
          </Field>

          <ModelFormFields draft={draft} onChange={handleDraftChange} />
        </FieldGroup>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={handleAdd} disabled={!isValid}>
          Add Model
        </Button>
      </DialogFooter>
    </>
  );
}

function AddModelDialog({ open, onOpenChange, ...formProps }: AddModelDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Model</DialogTitle>
          <DialogDescription>
            Register a model and the metadata AgentOne should use.
          </DialogDescription>
        </DialogHeader>

        <AddModelForm {...formProps} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ModelConfigDialog({ model, open, onOpenChange, onChange }: ModelConfigDialogProps) {
  const [draft, setDraft] = useState(() => toModelDraft(model));
  const details = parseModelDraft(draft, model);

  const handleSave = () => {
    if (!details) {
      return;
    }

    onChange({ ...model, ...details });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{draft.name.trim() || model.id}</DialogTitle>
        </DialogHeader>

        <div className="-mx-4 max-h-[60vh] overflow-y-auto px-4">
          <FieldGroup>
            <ModelFormFields draft={draft} onChange={setDraft} />
          </FieldGroup>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!details}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const ModelRow = memo(function ModelRow({
  model,
  source,
  showSourceBadge,
  onChange,
  onDelete,
}: ModelRowProps) {
  const [configOpen, setConfigOpen] = useState(false);

  return (
    <>
      <div className="flex h-10 items-center gap-2 border-b px-1 last:border-b-0">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="truncate text-sm font-medium">{getProviderModelName(model)}</span>
          {model.name ? (
            <span className="text-muted-foreground truncate text-xs">{model.id}</span>
          ) : null}
          {showSourceBadge && source !== "built-in" ? (
            <Badge variant="secondary">{source === "overridden" ? "Overridden" : "Custom"}</Badge>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => {
              setConfigOpen(true);
            }}
            aria-label={source === "built-in" ? "Override model" : "Configure model"}
          >
            <IconSettings />
          </Button>
          {source === "overridden" ? (
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => {
                onDelete(model.id);
              }}
              aria-label="Reset model override"
            >
              <IconArrowBackUp />
            </Button>
          ) : source === "custom" ? (
            <Button
              type="button"
              variant="destructive"
              size="icon"
              className="text-destructive hover:text-destructive size-8"
              onClick={() => {
                onDelete(model.id);
              }}
              aria-label="Delete model"
            >
              <IconTrash />
            </Button>
          ) : null}
        </div>
      </div>

      {configOpen ? (
        <ModelConfigDialog
          model={model}
          open={configOpen}
          onOpenChange={setConfigOpen}
          onChange={onChange}
        />
      ) : null}
    </>
  );
});

interface ProviderModelActionsMenuProps {
  canRefresh: boolean;
  canDeleteAll: boolean;
  hasBuiltInModels: boolean;
  onRefresh: () => void;
  onDeleteAll: () => void;
}

function ProviderModelActionsMenu({
  canRefresh,
  canDeleteAll,
  hasBuiltInModels,
  onRefresh,
  onDeleteAll,
}: ProviderModelActionsMenuProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const deleteAllLabel = hasBuiltInModels ? "Remove All Changes" : "Delete All Models";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="icon" aria-label="More model actions">
            <IconDots />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-max">
          <DropdownMenuGroup>
            <DropdownMenuItem variant="destructive" disabled={!canRefresh} onSelect={onRefresh}>
              <IconRefresh />
              Find Models and Remove Missing
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              disabled={!canDeleteAll}
              onSelect={() => setConfirmOpen(true)}
            >
              <IconTrash />
              {deleteAllLabel}
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{deleteAllLabel}?</AlertDialogTitle>
            <AlertDialogDescription>
              {hasBuiltInModels
                ? "Models you added and changes you made to built-in models will be removed."
                : "Every model for this provider will be removed."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={onDeleteAll}>
              {hasBuiltInModels ? "Remove" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function ProviderModelList({
  models,
  builtInModels = [],
  providerId,
  baseUrl,
  apiKey,
  headers,
  autoFetchOnMount,
  emptyDescription,
  onChange,
  onAutoFetch = onChange,
}: ProviderModelListProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [fetchState, setFetchState] = useState<"idle" | "fetching" | "success" | "error">("idle");
  const fetchResetTimeoutRef = useRef<number | null>(null);
  const hasAutoFetchedRef = useRef(false);
  const parentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (fetchResetTimeoutRef.current !== null) {
        window.clearTimeout(fetchResetTimeoutRef.current);
      }
    };
  }, []);

  const builtInModelIds = useMemo(
    () => new Set(builtInModels.map((model) => model.id)),
    [builtInModels],
  );

  const displayModels = useMemo<DisplayModel[]>(() => {
    const overridesById = new Map(models.map((model) => [model.id, model]));
    const merged: DisplayModel[] = builtInModels.map((builtInModel) => {
      const override = overridesById.get(builtInModel.id);
      return override
        ? { model: mergeModelOverride(builtInModel, override), source: "overridden" }
        : { model: builtInModel, source: "built-in" };
    });

    for (const model of models) {
      if (!builtInModelIds.has(model.id)) {
        merged.push({ model, source: "custom" });
      }
    }

    return merged.sort((left, right) =>
      collator.compare(getProviderModelName(left.model), getProviderModelName(right.model)),
    );
  }, [builtInModelIds, builtInModels, models]);

  const sortedModels = useMemo(() => {
    const query = searchQuery.trim();
    if (!query) {
      return displayModels;
    }

    return fuzzysort
      .go(query, displayModels, {
        keys: [(entry) => getProviderModelName(entry.model), (entry) => entry.model.id],
      })
      .map((result) => result.obj);
  }, [displayModels, searchQuery]);

  const hasBuiltInModels = builtInModels.length > 0;

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: sortedModels.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 40,
    getItemKey: (index) => sortedModels[index]?.model.id ?? index,
    overscan: 8,
  });

  const setFetchStateWithReset = (state: "success" | "error") => {
    setFetchState(state);

    if (fetchResetTimeoutRef.current !== null) {
      window.clearTimeout(fetchResetTimeoutRef.current);
    }

    fetchResetTimeoutRef.current = window.setTimeout(() => {
      setFetchState("idle");
      fetchResetTimeoutRef.current = null;
    }, 2000);
  };

  const handleAddModel = (model: ProviderModelMetadata) => {
    onChange((current) => [model, ...current.filter(({ id }) => id !== model.id)]);
    setIsAdding(false);
  };

  const handleUpdateModel = (model: ProviderModelMetadata) => {
    const currentModel = displayModels.find((entry) => entry.model.id === model.id)?.model;
    if (!currentModel || isSameModelMetadata(currentModel, model)) {
      return;
    }

    const nextModel = markEditedFields(currentModel, model);
    onChange((current) =>
      current.some(({ id }) => id === nextModel.id)
        ? current.map((entry) => (entry.id === nextModel.id ? nextModel : entry))
        : [nextModel, ...current],
    );
  };

  const handleDeleteModel = (modelId: string) => {
    onChange((current) => current.filter((model) => model.id !== modelId));
  };

  const handleFetchModels = async (removeMissing = false, applyModels = onChange) => {
    if (!baseUrl || fetchState !== "idle") {
      return;
    }

    setFetchState("fetching");

    try {
      const response = await discoverModels(baseUrl, apiKey, headers, providerId);
      const foundIds = new Set(response.map((model) => model.id));
      applyModels((current) => {
        const keptModels = removeMissing
          ? current.filter((model) => foundIds.has(model.id) || builtInModelIds.has(model.id))
          : current;
        const nextModels = mergeDiscoveredModels(keptModels, response, builtInModelIds);
        return haveModelsChanged(current, nextModels) ? nextModels : current;
      });

      setFetchStateWithReset("success");
    } catch (error) {
      logger.error(`Failed to fetch models from ${baseUrl}`, error);
      setFetchStateWithReset("error");
    }
  };

  useEffect(() => {
    if (!autoFetchOnMount || !baseUrl || hasAutoFetchedRef.current) {
      return;
    }

    hasAutoFetchedRef.current = true;
    void handleFetchModels(false, onAutoFetch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchIcon =
    fetchState === "fetching" ? (
      <Spinner />
    ) : fetchState === "success" ? (
      <IconCheck />
    ) : fetchState === "error" ? (
      <IconCircleX />
    ) : (
      <IconSparkles />
    );

  const findModelsButton = baseUrl ? (
    <Button
      type="button"
      variant="outline"
      onClick={() => void handleFetchModels()}
      disabled={fetchState !== "idle"}
    >
      {fetchIcon}
      Find Models
    </Button>
  ) : null;

  const addModelButton = (
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        setIsAdding(true);
      }}
    >
      <IconPlus data-icon="inline-start" />
      Add Model
    </Button>
  );

  const addModelDialog = (
    <AddModelDialog
      open={isAdding}
      onOpenChange={setIsAdding}
      existingIds={models.map((model) => model.id)}
      builtInModels={builtInModels}
      onAdd={handleAddModel}
    />
  );

  if (displayModels.length === 0) {
    return (
      <>
        <Empty className="min-h-72 border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconRobot />
            </EmptyMedia>
            <EmptyTitle>No models configured</EmptyTitle>
            <EmptyDescription>{emptyDescription}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="flex-row justify-center">
            {findModelsButton}
            {addModelButton}
          </EmptyContent>
        </Empty>
        {addModelDialog}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <SearchInput
          containerClassName="flex-1"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="Search models..."
          aria-label="Search models"
        />
        {findModelsButton}
        {addModelButton}
        <ProviderModelActionsMenu
          canRefresh={Boolean(baseUrl) && fetchState === "idle"}
          canDeleteAll={models.length > 0}
          hasBuiltInModels={hasBuiltInModels}
          onRefresh={() => void handleFetchModels(true)}
          onDeleteAll={() => onChange(() => [])}
        />
      </div>

      {addModelDialog}

      {sortedModels.length > 0 ? (
        <div ref={parentRef} className="max-h-[50vh] min-h-61 overflow-y-auto">
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: "100%",
              position: "relative",
            }}
          >
            {virtualizer.getVirtualItems().map((virtualItem) => {
              const { model, source } = sortedModels[virtualItem.index];

              return (
                <div
                  key={model.id}
                  className="absolute top-0 left-0 w-full"
                  style={{
                    transform: `translateY(${virtualItem.start}px)`,
                  }}
                >
                  <ModelRow
                    model={model}
                    source={source}
                    showSourceBadge={hasBuiltInModels}
                    onChange={handleUpdateModel}
                    onDelete={handleDeleteModel}
                  />
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <Empty className="min-h-61 border">
          <EmptyHeader>
            <EmptyTitle>No models found</EmptyTitle>
            <EmptyDescription>Try a different search.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  );
}
