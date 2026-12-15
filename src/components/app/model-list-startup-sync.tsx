import { getDefaultStore } from "jotai";
import { useEffect } from "react";

import {
  downloadedModelListAtom,
  loadPersistedModelList,
  MODEL_LIST_SYNC_CHECK_INTERVAL_MS,
  MODEL_LIST_SYNC_INTERVAL_MS,
  modelListStartupCompleteAtom,
  updateModelList,
} from "@/lib/ai/models/model-list";
import { lastModelListSyncTimestampAtom } from "@/lib/jotai/device-atoms";
import { getLogger } from "@/lib/logger";

const store = getDefaultStore();
const logger = getLogger(import.meta.url);

export function ModelListStartupSync() {
  useEffect(() => {
    let cancelled = false;
    let initialized = false;

    async function syncIfNeeded() {
      if (cancelled || !initialized) {
        return;
      }

      const lastSync = store.get(lastModelListSyncTimestampAtom);
      if (
        store.get(downloadedModelListAtom) !== null &&
        Date.now() - lastSync < MODEL_LIST_SYNC_INTERVAL_MS
      ) {
        return;
      }

      try {
        const result = await updateModelList();
        if (!cancelled && !result.ok) {
          logger.warn("Failed to update model directory", result.error);
        }
      } catch (error) {
        if (!cancelled) {
          logger.warn("Failed to sync model directory", error);
        }
      }
    }

    void (async () => {
      await loadPersistedModelList();
      initialized = true;
      await syncIfNeeded();
    })()
      .catch((error) => {
        if (!cancelled) {
          logger.warn("Failed to sync model directory on startup", error);
        }
      })
      .finally(() => {
        if (!cancelled) {
          store.set(modelListStartupCompleteAtom, true);
        }
      });

    const interval = setInterval(() => {
      void syncIfNeeded();
    }, MODEL_LIST_SYNC_CHECK_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return null;
}
