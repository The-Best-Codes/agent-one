import { IconFilter, IconInfoCircle } from "@tabler/icons-react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useCallback, useMemo, useState } from "react";

import { SearchInput } from "@/components/common/search-input";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { useRefreshModelList } from "@/hooks/use-refresh-model-list";
import { modelListStatusAtom } from "@/lib/ai/models/model-list";
import { collator, includesText } from "@/lib/intl";
import { setCustomProviderApiKeyAtom } from "@/lib/jotai/custom-provider-api-key-atoms";
import {
  addCustomProviderAtom,
  type NewCustomProviderData,
} from "@/lib/jotai/custom-provider-atoms";
import { showEnabledProvidersFirstAtom } from "@/lib/jotai/device-atoms";
import {
  providerListItemsAtom,
  type ProviderKind,
  type ProviderRef,
} from "@/lib/jotai/providers-atoms";

import { ModelListMenu } from "./model-list-menu";
import { AddProviderButton } from "./provider-actions";
import { ProviderItemDialogs, ProviderListItem } from "./provider-list-item";
import { VirtualizedProviderList } from "./virtualized-provider-list";

export function ProvidersIntro() {
  const { hasDownloadedList, isStartupComplete } = useAtomValue(modelListStatusAtom);
  const { isRefreshing, refresh } = useRefreshModelList();

  if (!isStartupComplete || hasDownloadedList) return null;

  return (
    <Alert>
      <IconInfoCircle />
      <AlertTitle>Model list missing</AlertTitle>
      <AlertDescription>
        Built-in provider models won&apos;t appear in the model selector until the model list is
        downloaded.
      </AlertDescription>
      <AlertAction>
        <Button
          variant="outline"
          size="xs"
          disabled={isRefreshing}
          onClick={() => {
            void refresh();
          }}
        >
          {isRefreshing && <Spinner data-icon="inline-start" />}
          Download
        </Button>
      </AlertAction>
    </Alert>
  );
}

const PROVIDER_FILTERS = [
  { id: "all", label: "All providers" },
  { id: "on", label: "Turned on" },
  { id: "not-set-up", label: "Not set up" },
  { id: "built-in", label: "Built-in" },
  { id: "self-hosted", label: "Self-hosted" },
  { id: "custom", label: "Custom" },
] as const;

type ProviderFilter = (typeof PROVIDER_FILTERS)[number]["id"];

function isTurnedOn(provider: { isSetUp: boolean; enabled: boolean }) {
  return provider.isSetUp && provider.enabled;
}

function matchesProviderFilter(
  provider: { kind: ProviderKind; isSetUp: boolean; enabled: boolean },
  filter: ProviderFilter,
) {
  switch (filter) {
    case "all":
      return true;
    case "on":
      return isTurnedOn(provider);
    case "not-set-up":
      return !provider.isSetUp;
    default:
      return provider.kind === filter;
  }
}

export function Providers() {
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<ProviderFilter>("all");
  const [showEnabledFirst, setShowEnabledFirst] = useAtom(showEnabledProvidersFirstAtom);
  const [activeProvider, setActiveProvider] = useState<{
    provider: ProviderRef;
    mode: "setup" | "edit";
  } | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const providers = useAtomValue(providerListItemsAtom);
  const addCustomProvider = useSetAtom(addCustomProviderAtom);
  const setCustomProviderApiKey = useSetAtom(setCustomProviderApiKeyAtom);
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredProviders = useMemo(
    () =>
      providers
        .filter(
          (provider) =>
            matchesProviderFilter(provider, filter) && includesText(provider.name, normalizedQuery),
        )
        .sort(
          (left, right) =>
            (showEnabledFirst ? Number(isTurnedOn(right)) - Number(isTurnedOn(left)) : 0) ||
            collator.compare(left.name, right.name),
        ),
    [filter, normalizedQuery, providers, showEnabledFirst],
  );

  const handleOpenProvider = useCallback((provider: ProviderRef, mode: "setup" | "edit") => {
    setActiveProvider({ provider, mode });
    setDialogOpen(true);
  }, []);

  const handleAddProvider = (data: NewCustomProviderData, apiKey: string) => {
    const providerId = addCustomProvider(data);

    if (apiKey) {
      void setCustomProviderApiKey(providerId, apiKey);
    }
  };

  return (
    <>
      <div className="flex gap-2">
        <ButtonGroup className="flex-1">
          <SearchInput
            placeholder="Search providers..."
            aria-label="Search providers"
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value);
            }}
            containerClassName="flex-1"
            className="rounded-r-none"
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="relative"
                aria-label={
                  filter === "all"
                    ? "Filter providers"
                    : `Filter: ${PROVIDER_FILTERS.find((item) => item.id === filter)?.label}`
                }
              >
                <IconFilter />
                {filter !== "all" && (
                  <span className="bg-primary absolute top-0.5 right-0.5 size-1.5 rounded-full" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-48">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Show</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={filter}
                  onValueChange={(value) => setFilter(value as ProviderFilter)}
                >
                  {PROVIDER_FILTERS.map((item) => (
                    <DropdownMenuRadioItem key={item.id} value={item.id}>
                      {item.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuCheckboxItem
                  checked={showEnabledFirst}
                  onCheckedChange={setShowEnabledFirst}
                >
                  Show turned on first
                </DropdownMenuCheckboxItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
        <AddProviderButton onAddProvider={handleAddProvider} />
        <ModelListMenu />
      </div>

      {filteredProviders.length > 0 ? (
        <VirtualizedProviderList
          items={filteredProviders}
          getKey={(provider) => `${provider.kind}:${provider.id}`}
          label="Providers"
          searchQuery={normalizedQuery}
          renderItem={(provider) => (
            <ProviderListItem kind={provider.kind} id={provider.id} onOpen={handleOpenProvider} />
          )}
        />
      ) : (
        <p className="text-muted-foreground py-4 text-center text-sm">No providers found.</p>
      )}

      {activeProvider ? (
        <ProviderItemDialogs
          key={`${activeProvider.provider.kind}:${activeProvider.provider.id}`}
          provider={activeProvider.provider}
          mode={activeProvider.mode}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
        />
      ) : null}
    </>
  );
}
