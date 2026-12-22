import { atom, type Atom } from "jotai";
import { atomWithStorage, unwrap } from "jotai/utils";

import { loadable } from "@/lib/jotai/loadable";
import { keyringStorage } from "@/lib/storage/keyring-storage";

const STORAGE_KEY = "agent-one-local-provider-api-keys";

type LocalProviderApiKeys = Record<string, string>;

export const localProviderApiKeysStorageAtom = atomWithStorage<LocalProviderApiKeys>(
  STORAGE_KEY,
  {},
  keyringStorage,
  { getOnInit: true },
);

export const localProviderApiKeysAtom = unwrap(
  localProviderApiKeysStorageAtom,
  (prev) => prev ?? {},
);

export const localProviderApiKeysLoadableAtom = loadable(localProviderApiKeysStorageAtom);

const localProviderApiKeyAtomCache = new Map<string, Atom<string>>();

export function getLocalProviderApiKeyAtom(providerId: string) {
  const cachedAtom = localProviderApiKeyAtomCache.get(providerId);
  if (cachedAtom) {
    return cachedAtom;
  }

  const apiKeyAtom = atom((get) => get(localProviderApiKeysAtom)[providerId] ?? "");
  localProviderApiKeyAtomCache.set(providerId, apiKeyAtom);
  return apiKeyAtom;
}

export const setLocalProviderApiKeyAtom = atom(
  null,
  async (get, set, providerId: string, apiKey: string) => {
    const rest = { ...get(localProviderApiKeysAtom) };
    delete rest[providerId];
    await set(localProviderApiKeysStorageAtom, apiKey ? { ...rest, [providerId]: apiKey } : rest);
  },
);
