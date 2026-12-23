import { atom, getDefaultStore } from "jotai";
import { toast } from "sonner";

import { getLogger } from "@/lib/logger";
import { keyringStorage, UnrecoverableItemError } from "@/lib/storage/keyring-storage";

const logger = getLogger(import.meta.url);

type ApiKeyMap = Record<string, string>;

export function createApiKeyMapStorage(storageKey: string) {
  const mapAtom = atom<ApiKeyMap | Promise<ApiKeyMap>>(
    keyringStorage.getItem<ApiKeyMap>(storageKey, {}),
  );
  let queue: Promise<void> = Promise.resolve();

  mapAtom.onMount = (setKeys) => {
    const previous = getDefaultStore().get(mapAtom);
    const reload = queue
      .then(() => keyringStorage.readItem<ApiKeyMap>(storageKey, {}))
      .catch((error: unknown) => {
        logger.warn(`Failed to reload saved API keys in "${storageKey}":`, error);
        return previous;
      });
    queue = reload.then(() => undefined);
    setKeys(reload);
  };

  const readSaved = async () => {
    try {
      return await keyringStorage.readItem<ApiKeyMap>(storageKey, {});
    } catch (error) {
      if (!(error instanceof UnrecoverableItemError)) throw error;
      logger.warn(`Replacing unrecoverable saved API keys in "${storageKey}":`, error);
      return getDefaultStore().get(mapAtom);
    }
  };

  const write = (providerId: string, apiKey: string) => {
    const update = queue.then(async () => {
      const next = { ...(await readSaved()) };
      delete next[providerId];
      if (apiKey) next[providerId] = apiKey;
      if (!(await keyringStorage.trySetItem(storageKey, next))) {
        throw new Error(`Failed to save "${storageKey}"`);
      }
      getDefaultStore().set(mapAtom, next);
    });
    queue = update.catch(() => undefined);
    return update;
  };

  const writeWithToast = async (providerId: string, apiKey: string) => {
    try {
      await write(providerId, apiKey);
    } catch (error) {
      logger.error("Failed to update saved API keys:", error);
      toast.error("Couldn't update your API key", {
        id: "api-key-update-error",
        description:
          "AgentOne couldn't access your device's secure storage, so the saved key wasn't changed.",
      });
      throw error;
    }
  };

  return { mapAtom, write, writeWithToast };
}
