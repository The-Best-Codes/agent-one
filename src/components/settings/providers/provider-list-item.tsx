import { IconAlertTriangle, IconSettings } from "@tabler/icons-react";
import { useAtomValue, useSetAtom } from "jotai";
import { memo, useState } from "react";

import { ProviderLogo } from "@/components/common/provider-logo";
import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Button } from "@/components/ui/button";
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Switch } from "@/components/ui/switch";
import { deleteCustomProviderApiKeyAtom } from "@/lib/jotai/custom-provider-api-key-atoms";
import { deleteCustomProviderAtom } from "@/lib/jotai/custom-provider-atoms";
import {
  getProviderApiKeyAtom,
  getProviderStateAtom,
  updateProviderAtom,
  type ProviderRef,
} from "@/lib/jotai/providers-atoms";

import { ProviderDialog } from "./provider-dialog";
import { DeleteProviderDialog } from "./provider-dialogs";

export const ProviderListItem = memo(function ProviderListItem({ kind, id }: ProviderRef) {
  const state = useAtomValue(getProviderStateAtom({ kind, id }));
  const apiKey = useAtomValue(getProviderApiKeyAtom({ kind, id }));
  const updateProvider = useSetAtom(updateProviderAtom);
  const deleteCustomProvider = useSetAtom(deleteCustomProviderAtom);
  const deleteCustomProviderApiKey = useSetAtom(deleteCustomProviderApiKeyAtom);
  const [dialogMode, setDialogMode] = useState<"setup" | "edit">("edit");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  if (!state) {
    return null;
  }

  const showMissingKeyWarning =
    state.kind === "built-in" && state.isSetUp && state.enabled && !apiKey && !state.hasEnvKey;

  const openDialog = () => {
    setDialogMode(state.isSetUp ? "edit" : "setup");
    setDialogOpen(true);
  };

  return (
    <>
      <Item size="xs" className="py-1.5 pr-0 pl-0.5">
        <ItemMedia>
          <ProviderLogo id={state.id} title={state.name} />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>
            <button
              type="button"
              className="cursor-pointer truncate text-left outline-none"
              onClick={openDialog}
            >
              {state.name}
            </button>
            {showMissingKeyWarning ? (
              <AdaptiveTooltip>
                <AdaptiveTooltipTrigger asChild>
                  <span className="text-muted-foreground inline-flex">
                    <IconAlertTriangle className="size-4" />
                  </span>
                </AdaptiveTooltipTrigger>
                <AdaptiveTooltipContent>No API key set</AdaptiveTooltipContent>
              </AdaptiveTooltip>
            ) : null}
          </ItemTitle>
        </ItemContent>
        <ItemActions>
          {state.isSetUp ? (
            <>
              <Button
                variant="outline"
                size="icon-xs"
                aria-label={`Configure ${state.name}`}
                onClick={openDialog}
              >
                <IconSettings />
              </Button>
              <Switch
                className="after:inset-y-0"
                checked={state.enabled}
                onCheckedChange={(enabled) => updateProvider(state, { enabled })}
                aria-label={`Use ${state.name}`}
              />
            </>
          ) : (
            <Button variant="outline" size="xs" onClick={openDialog}>
              Set up
            </Button>
          )}
        </ItemActions>
      </Item>

      <ProviderDialog
        provider={state}
        mode={dialogMode}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onDelete={state.kind === "custom" ? () => setDeleteDialogOpen(true) : undefined}
      />

      {state.kind === "custom" ? (
        <DeleteProviderDialog
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          providerName={state.name}
          onConfirm={() => {
            setDeleteDialogOpen(false);
            setDialogOpen(false);
            deleteCustomProvider(state.id);
            void deleteCustomProviderApiKey(state.id);
          }}
        />
      ) : null}
    </>
  );
});
