import { atom, type Atom, getDefaultStore } from "jotai";
import { atomFamily } from "jotai-family";

import { modelListDataAtom } from "@/lib/ai/models/model-list";
import { fetchProviderModelMetadata } from "@/lib/ai/providers/custom-provider-factory";
import {
  getBuiltInModelListUrl,
  getBuiltInProviderGuide,
  getDirectoryProviderInfo,
  type ProviderGuide,
} from "@/lib/ai/providers/provider-info";
import {
  getBuiltInProviderModels,
  haveModelsChanged,
  mergeDiscoveredModels,
  type ProviderModelMetadata,
  type UpdateModels,
} from "@/lib/ai/providers/provider-models";
import {
  getEffectiveApiKey,
  getProviderById,
  hasEnvKey,
  PROVIDER_REGISTRY,
  type ProviderId,
} from "@/lib/ai/providers/registry";
import { getApiKeyAtom, getApiKeyBaseAtom } from "@/lib/jotai/api-key-atoms";
import {
  customProviderApiKeysStorageAtom,
  getCustomProviderApiKeyAtom,
  setCustomProviderApiKeyAtom,
} from "@/lib/jotai/custom-provider-api-key-atoms";
import {
  type CustomProviderApiType,
  customProvidersAtom,
  getCustomProviderAtom,
  updateCustomProviderAtom,
} from "@/lib/jotai/custom-provider-atoms";
import { providerSetupDismissedAtom } from "@/lib/jotai/device-atoms";
import {
  getLocalProviderApiKeyAtom,
  localProviderApiKeysStorageAtom,
  setLocalProviderApiKeyAtom,
} from "@/lib/jotai/local-provider-api-key-atoms";
import {
  getLocalProviderAtom,
  normalizedLocalProvidersAtom,
  updateLocalProviderAtom,
} from "@/lib/jotai/local-provider-atoms";
import { getProviderConfigAtom, normalizeProviderConfig } from "@/lib/jotai/provider-atoms";
import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

export type ProviderKind = "built-in" | "self-hosted" | "custom";

export interface ProviderRef {
  kind: ProviderKind;
  id: string;
}

interface ProviderEntry extends ProviderRef {
  name: string;
}

export interface ProviderState extends ProviderEntry {
  baseUrl?: string;
  apiType?: CustomProviderApiType;
  modelListUrl?: string;
  enabled: boolean;
  isSetUp: boolean;
  discoverModelsOnStartup: boolean;
  headers: Record<string, string>;
  models: ProviderModelMetadata[];
  builtInModels: ProviderModelMetadata[];
  hasEnvKey: boolean;
  guide?: ProviderGuide;
}

interface ProviderUpdates {
  name?: string;
  baseUrl?: string;
  apiType?: CustomProviderApiType;
  enabled?: boolean;
  setUp?: boolean;
  discoverModelsOnStartup?: boolean;
  headers?: Record<string, string>;
  models?: ProviderModelMetadata[];
}

const DEFAULT_DISCOVER_MODELS_ON_STARTUP: Record<ProviderKind, boolean> = {
  "built-in": false,
  "self-hosted": true,
  custom: false,
};

const EMPTY_MODELS: ProviderModelMetadata[] = [];

const BUILT_IN_PROVIDER_ENTRIES: ProviderEntry[] = PROVIDER_REGISTRY.filter(
  (provider) => provider.id !== "agent-one",
).map((provider) => ({ kind: "built-in", id: provider.id, name: provider.label }));

const providerEntriesAtom = atom<ProviderEntry[]>((get) => [
  ...BUILT_IN_PROVIDER_ENTRIES,
  ...get(normalizedLocalProvidersAtom).map((provider): ProviderEntry => ({
    kind: "self-hosted",
    id: provider.id,
    name: provider.name,
  })),
  ...get(customProvidersAtom).map((provider): ProviderEntry => ({
    kind: "custom",
    id: provider.id,
    name: provider.name,
  })),
]);

function toKey({ kind, id }: ProviderRef) {
  return `${kind}:${id}`;
}

function fromKey(key: string): ProviderRef {
  const separatorIndex = key.indexOf(":");
  return {
    kind: key.slice(0, separatorIndex) as ProviderKind,
    id: key.slice(separatorIndex + 1),
  };
}

const builtInModelsAtomFamily = atomFamily((providerId: string) =>
  atom((get) => getBuiltInProviderModels(providerId, get(modelListDataAtom))),
);

const providerStateAtomFamily = atomFamily((key: string) =>
  atom((get): ProviderState | undefined => {
    const { kind, id } = fromKey(key);

    if (kind === "built-in") {
      const definition = getProviderById(id as ProviderId);
      const config = normalizeProviderConfig(get(getProviderConfigAtom(id as ProviderId)));
      const info = getDirectoryProviderInfo(id, get(modelListDataAtom));
      const modelListUrl = getBuiltInModelListUrl(info);

      return {
        kind,
        id,
        name: definition.label,
        modelListUrl,
        enabled: config.enabled,
        isSetUp:
          config.enabled ||
          (config.setUp ??
            (config.models.length > 0 ||
              Object.keys(config.headers).length > 0 ||
              Boolean(get(getApiKeyAtom(id as ProviderId))) ||
              Boolean(get(providerSetupDismissedAtom)[id]))),
        discoverModelsOnStartup:
          Boolean(modelListUrl) &&
          (config.discoverModelsOnStartup ?? DEFAULT_DISCOVER_MODELS_ON_STARTUP[kind]),
        headers: config.headers,
        models: config.models,
        builtInModels: get(builtInModelsAtomFamily(id)),
        hasEnvKey: hasEnvKey(id as ProviderId),
        guide: getBuiltInProviderGuide(definition.label, info),
      };
    }

    const provider =
      kind === "self-hosted" ? get(getLocalProviderAtom(id)) : get(getCustomProviderAtom(id));
    if (!provider) {
      return undefined;
    }

    return {
      kind,
      id,
      name: provider.name,
      baseUrl: provider.baseUrl,
      apiType: kind === "custom" ? get(getCustomProviderAtom(id))?.apiType : undefined,
      modelListUrl: provider.baseUrl.trim() || undefined,
      enabled: provider.enabled,
      isSetUp: true,
      discoverModelsOnStartup:
        provider.discoverModelsOnStartup ?? DEFAULT_DISCOVER_MODELS_ON_STARTUP[kind],
      headers: provider.headers,
      models: provider.models,
      builtInModels: EMPTY_MODELS,
      hasEnvKey: false,
    };
  }),
);

export function getProviderStateAtom(ref: ProviderRef) {
  return providerStateAtomFamily(toKey(ref));
}

export function getProviderApiKeyAtom({ kind, id }: ProviderRef): Atom<string> {
  if (kind === "built-in") {
    return getApiKeyAtom(id as ProviderId);
  }

  return kind === "custom" ? getCustomProviderApiKeyAtom(id) : getLocalProviderApiKeyAtom(id);
}

export const updateProviderAtom = atom(
  null,
  (get, set, { kind, id }: ProviderRef, updates: ProviderUpdates) => {
    const { name, baseUrl, apiType, setUp, ...sharedUpdates } = updates;

    if (kind === "built-in") {
      const setUpAfterEdit = get(getProviderStateAtom({ kind, id }))?.isSetUp ? undefined : false;
      const nextSetUp = setUp ?? (sharedUpdates.enabled === undefined ? setUpAfterEdit : true);
      set(getProviderConfigAtom(id as ProviderId), (previous) => ({
        ...previous,
        ...sharedUpdates,
        ...(nextSetUp === undefined ? {} : { setUp: nextSetUp }),
      }));
      return;
    }

    if (kind === "self-hosted") {
      set(updateLocalProviderAtom, id, {
        ...sharedUpdates,
        ...(baseUrl === undefined ? {} : { baseUrl }),
      });
      return;
    }

    set(updateCustomProviderAtom, id, {
      ...sharedUpdates,
      ...(name === undefined ? {} : { name }),
      ...(baseUrl === undefined ? {} : { baseUrl }),
      ...(apiType === undefined ? {} : { apiType }),
    });
  },
);

export const updateProviderModelsAtom = atom(
  null,
  (get, set, ref: ProviderRef, updateModels: UpdateModels) => {
    const current = get(getProviderStateAtom(ref))?.models;
    if (!current) {
      return;
    }

    const models = updateModels(current);
    if (models !== current) {
      set(updateProviderAtom, ref, { models });
    }
  },
);

export const setProviderApiKeyAtom = atom(
  null,
  async (_get, set, { kind, id }: ProviderRef, apiKey: string) => {
    if (kind === "built-in") {
      await set(getApiKeyAtom(id as ProviderId), apiKey);
    } else if (kind === "custom") {
      await set(setCustomProviderApiKeyAtom, id, apiKey);
    } else {
      await set(setLocalProviderApiKeyAtom, id, apiKey);
    }
  },
);

async function loadProviderApiKey({ kind, id }: ProviderRef) {
  const store = getDefaultStore();

  if (kind === "built-in") {
    const storedKey = await store.get(getApiKeyBaseAtom(id as ProviderId));
    return getEffectiveApiKey(id as ProviderId, storedKey);
  }

  if (kind === "custom") {
    return (await store.get(customProviderApiKeysStorageAtom))[id] ?? "";
  }

  return (await store.get(localProviderApiKeysStorageAtom))[id] ?? "";
}

export async function discoverProviderModels(ref: ProviderRef) {
  const store = getDefaultStore();
  const state = store.get(getProviderStateAtom(ref));
  if (!state?.modelListUrl) {
    return;
  }

  const apiKey = await loadProviderApiKey(ref);
  if (state.kind === "built-in" && !apiKey) {
    return;
  }

  const discoveredModels = await fetchProviderModelMetadata(
    state.modelListUrl,
    apiKey,
    state.headers,
    state.id,
  );
  const current = store.get(getProviderStateAtom(ref));
  if (!current || current.modelListUrl !== state.modelListUrl) {
    return;
  }

  const models = mergeDiscoveredModels(
    current.models,
    discoveredModels,
    new Set(current.builtInModels.map((model) => model.id)),
  );
  if (haveModelsChanged(current.models, models)) {
    store.set(updateProviderAtom, ref, { models });
  }
}

export async function discoverModelsAutomatically(kinds: ProviderKind[]) {
  const store = getDefaultStore();
  const providers = store.get(providerEntriesAtom).filter((entry) => {
    if (!kinds.includes(entry.kind)) {
      return false;
    }

    const state = store.get(getProviderStateAtom(entry));
    return state?.enabled && state.isSetUp && state.discoverModelsOnStartup;
  });

  await Promise.all(
    providers.map(async (entry) => {
      try {
        await discoverProviderModels(entry);
      } catch (error) {
        logger.warn(`Failed to discover models for ${entry.kind} provider ${entry.id}`, error);
      }
    }),
  );
}

export const providerListItemsAtom = atom((get) =>
  get(providerEntriesAtom).map((entry) => {
    const state = get(getProviderStateAtom(entry));
    return {
      ...entry,
      isSetUp: state?.isSetUp ?? false,
      enabled: state?.enabled ?? false,
    };
  }),
);
