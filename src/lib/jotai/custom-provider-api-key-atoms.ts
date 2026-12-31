import { atom, getDefaultStore } from "jotai";
import { atomFamily } from "jotai-family";
import { unwrap } from "jotai/utils";

import { createApiKeyMapStorage } from "@/lib/jotai/api-key-map-storage";
import { loadable } from "@/lib/jotai/loadable";
import { encryptedSyncManager } from "@/lib/sync/encrypted-sync-manager";

const STORAGE_KEY = "agent-one-custom-provider-api-keys";
const SYNC_PREFIX = "customProviderKey:";

const { mapAtom: baseAtom, write, writeWithToast } = createApiKeyMapStorage(STORAGE_KEY);

export const customProviderApiKeysStorageAtom = baseAtom;
export const customProviderApiKeysAtom = unwrap(baseAtom, (prev) => prev ?? {});
export const customProviderApiKeysLoadableAtom = loadable(baseAtom);

export const getCustomProviderApiKeyAtom = atomFamily((providerId: string) =>
  atom((get) => get(customProviderApiKeysAtom)[providerId] ?? ""),
);

export const setCustomProviderApiKeyAtom = atom(
  null,
  async (_get, _set, providerId: string, apiKey: string) => {
    await writeWithToast(providerId, apiKey);
    encryptedSyncManager.markDirty(`${SYNC_PREFIX}${providerId}`);
  },
);

export const deleteCustomProviderApiKeyAtom = atom(null, async (_get, _set, providerId: string) => {
  await writeWithToast(providerId, "");
  encryptedSyncManager.markDirty(`${SYNC_PREFIX}${providerId}`);
});

encryptedSyncManager.registerSource({
  prefix: SYNC_PREFIX,
  readAll: async () => getDefaultStore().get(baseAtom),
  write: (providerId, apiKey) => write(providerId, typeof apiKey === "string" ? apiKey : ""),
});
