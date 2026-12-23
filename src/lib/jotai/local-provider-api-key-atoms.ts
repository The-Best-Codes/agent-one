import { atom, type Atom } from "jotai";
import { unwrap } from "jotai/utils";

import { createApiKeyMapStorage } from "@/lib/jotai/api-key-map-storage";
import { loadable } from "@/lib/jotai/loadable";

const STORAGE_KEY = "agent-one-local-provider-api-keys";

const { mapAtom, writeWithToast } = createApiKeyMapStorage(STORAGE_KEY);

export const localProviderApiKeysStorageAtom = mapAtom;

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
  (_get, _set, providerId: string, apiKey: string) => writeWithToast(providerId, apiKey),
);
