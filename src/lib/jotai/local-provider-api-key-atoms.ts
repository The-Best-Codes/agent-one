import { atom } from "jotai";
import { atomFamily } from "jotai-family";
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

export const getLocalProviderApiKeyAtom = atomFamily((providerId: string) =>
  atom((get) => get(localProviderApiKeysAtom)[providerId] ?? ""),
);

export const setLocalProviderApiKeyAtom = atom(
  null,
  (_get, _set, providerId: string, apiKey: string) => writeWithToast(providerId, apiKey),
);
