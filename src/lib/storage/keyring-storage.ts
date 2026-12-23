import { invoke } from "@tauri-apps/api/core";

import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

interface StorageResponse {
  value: string | null;
  error: string | null;
}

export class UnrecoverableItemError extends Error {}

export const keyringStorage = {
  readItem: async <T>(key: string, initialValue: T): Promise<T> => {
    const defaultJson = JSON.stringify(initialValue);
    const response: StorageResponse = await invoke("storage_get_item", {
      key,
      defaultJson,
    });

    if (response.error) throw new UnrecoverableItemError(response.error);
    if (!response.value) return initialValue;

    try {
      return JSON.parse(response.value);
    } catch (error) {
      throw new UnrecoverableItemError("Stored value is not valid JSON", { cause: error });
    }
  },

  getItem: async <T>(key: string, initialValue: T): Promise<T> => {
    try {
      return await keyringStorage.readItem(key, initialValue);
    } catch (error) {
      logger.warn(`Error getting key "${key}" from keyring:`, error);
      return initialValue;
    }
  },

  setItem: async <T>(key: string, value: T): Promise<void> => {
    await keyringStorage.trySetItem(key, value);
  },

  trySetItem: async <T>(key: string, value: T): Promise<boolean> => {
    try {
      const jsonValue = JSON.stringify(value);
      await invoke("storage_set_item", {
        key,
        valueJson: jsonValue,
      });
      return true;
    } catch (error) {
      logger.error(`Error setting key "${key}" in keyring:`, error);
      return false;
    }
  },

  removeItem: async (key: string): Promise<void> => {
    await keyringStorage.tryRemoveItem(key);
  },

  tryRemoveItem: async (key: string): Promise<boolean> => {
    try {
      await invoke("storage_remove_item", { key });
      return true;
    } catch (error) {
      logger.error(`Error removing key "${key}" from keyring:`, error);
      return false;
    }
  },

  hasItem: async (key: string): Promise<boolean> => {
    try {
      return await invoke("storage_has_item", { key });
    } catch (error) {
      logger.error(`Error checking key "${key}" in keyring:`, error);
      return false;
    }
  },
};
