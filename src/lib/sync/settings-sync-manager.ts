import { getDefaultStore } from "jotai";
import debounce from "lodash.debounce";

import { authClient, getAuthToken, SERVER_URL } from "@/lib/auth/auth-client";
import { syncEnabledAtom } from "@/lib/jotai/sync-atoms";
import { getLogger } from "@/lib/logger";
import { DEFAULT_SETTINGS, SETTING_KEYS, type SettingKey } from "@/lib/settings/definitions";

import { SETTING_PREFIX } from "../jotai/settings-atoms";

const logger = getLogger(import.meta.url);

const TIMESTAMPS_LS_KEY = "agent-one-setting-timestamps";
const DEBOUNCE_MS = 2000;
const INITIAL_RETRY_MS = 2000;
const MAX_RETRY_MS = 600_000;
const REQUEST_TIMEOUT_MS = 30_000;

type TimestampMap = Partial<Record<SettingKey, number>>;
type SettingEntry = { value: unknown; updatedAt: number };
type ServerSettings = Record<string, SettingEntry>;

function loadTimestamps(): TimestampMap {
  try {
    const raw = localStorage.getItem(TIMESTAMPS_LS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    logger.verbose("Timestamps in localStorage were corrupt, starting fresh");
  }
  return {};
}

function saveTimestamps(timestamps: TimestampMap): void {
  try {
    localStorage.setItem(TIMESTAMPS_LS_KEY, JSON.stringify(timestamps));
  } catch {
    logger.warn("Failed to save timestamps to localStorage");
  }
}

function readLocalSetting(key: SettingKey): unknown {
  try {
    const raw = localStorage.getItem(`${SETTING_PREFIX}${key}`);
    if (raw !== null) return JSON.parse(raw);
  } catch {
    logger.verbose(`Failed to read setting ${key} from localStorage`);
  }
  return undefined;
}

function isDefaultSetting(key: SettingKey, value: unknown): boolean {
  return JSON.stringify(value) === JSON.stringify(DEFAULT_SETTINGS[key]);
}

class SettingsSyncManager {
  private timestamps: TimestampMap;
  private dirtyKeys: Set<SettingKey> = new Set();
  private pullPromise: Promise<void> | null = null;
  private atomSetters = new Map<SettingKey, (value: unknown) => void>();
  private pushRetryMs = INITIAL_RETRY_MS;
  private retryTimeout: ReturnType<typeof setTimeout> | null = null;

  private debouncedPush = debounce(() => {
    void this.push();
  }, DEBOUNCE_MS);

  constructor() {
    this.timestamps = loadTimestamps();
    const keyCount = Object.keys(this.timestamps).length;
    logger.verbose(`SettingsSyncManager initialized with ${keyCount} tracked timestamps`);

    const store = getDefaultStore();
    store.sub(syncEnabledAtom, () => {
      if (store.get(syncEnabledAtom)) {
        logger.verbose("Sync enabled, pushing modified local settings and pulling remote settings");
        this.timestamps = loadTimestamps();
        this.queueModifiedSettings();
        void this.push();
        void this.pull();
      } else {
        this.clearRetry();
      }
    });
  }

  enable({ overwriteRemote }: { overwriteRemote: boolean }): void {
    const store = getDefaultStore();
    if (store.get(syncEnabledAtom)) return;

    if (overwriteRemote) {
      const now = Date.now();
      for (const key of SETTING_KEYS) this.timestamps[key] = now;
      saveTimestamps(this.timestamps);
      logger.verbose("Marked all local settings as newest before enabling sync");
    }

    store.set(syncEnabledAtom, true);
  }

  registerAtomSetter(key: SettingKey, setter: (value: unknown) => void): void {
    this.atomSetters.set(key, setter);
    logger.verbose("Registered atom setter for key:", key);
  }

  markDirty(key: SettingKey): void {
    const now = Date.now();
    this.timestamps[key] = now;
    saveTimestamps(this.timestamps);

    if (!getDefaultStore().get(syncEnabledAtom)) return;

    this.dirtyKeys.add(key);
    logger.verbose(
      `Marked key dirty: ${key} (timestamp: ${now}, total dirty: ${this.dirtyKeys.size})`,
    );
    this.debouncedPush();
  }

  private queueModifiedSettings(): void {
    for (const key of SETTING_KEYS) {
      const value = readLocalSetting(key);
      if (
        this.timestamps[key] === undefined &&
        (value === undefined || isDefaultSetting(key, value))
      ) {
        continue;
      }

      this.timestamps[key] ??= Date.now();
      this.dirtyKeys.add(key);
    }
    saveTimestamps(this.timestamps);
  }

  private clearRetry(): void {
    if (this.retryTimeout) {
      clearTimeout(this.retryTimeout);
      this.retryTimeout = null;
    }
    this.pushRetryMs = INITIAL_RETRY_MS;
  }

  onSignedOut(): void {
    this.debouncedPush.cancel();
    this.clearRetry();
  }

  private scheduleRetry(): void {
    if (!getDefaultStore().get(syncEnabledAtom) || this.retryTimeout) return;

    const delay = this.pushRetryMs;
    this.pushRetryMs = Math.min(this.pushRetryMs * 2, MAX_RETRY_MS);
    logger.verbose(`Scheduling settings sync retry in ${delay}ms`);
    this.retryTimeout = setTimeout(() => {
      this.retryTimeout = null;
      void this.push();
    }, delay);
  }

  syncNow(): void {
    if (!getDefaultStore().get(syncEnabledAtom)) return;

    this.queueModifiedSettings();
    void this.push();
    void this.pull();
  }

  private async push(): Promise<void> {
    if (!getDefaultStore().get(syncEnabledAtom) || !getAuthToken()) return;

    if (this.dirtyKeys.size === 0) {
      logger.verbose("Push called but no dirty keys, skipping");
      return;
    }

    const keys = [...this.dirtyKeys];
    this.dirtyKeys.clear();
    logger.verbose(`Pushing dirty keys to server:`, keys);

    const payload: ServerSettings = {};
    for (const key of keys) {
      const updatedAt = this.timestamps[key];
      if (updatedAt !== undefined) {
        payload[key] = { value: readLocalSetting(key) ?? DEFAULT_SETTINGS[key], updatedAt };
      }
    }

    const payloadKeyCount = Object.keys(payload).length;
    if (payloadKeyCount === 0) {
      logger.verbose("No valid payload entries after reading localStorage");
      return;
    }

    try {
      logger.verbose(`Sending PUT to /api/sync/settings with ${payloadKeyCount} keys`);

      const { error } = await authClient.$fetch(`${SERVER_URL}/api/sync/settings`, {
        method: "PUT",
        body: { settings: payload },
        timeout: REQUEST_TIMEOUT_MS,
      });

      if (error) {
        throw new Error(`Server returned error: ${JSON.stringify(error)}`);
      }

      logger.verbose(`Push succeeded for ${payloadKeyCount} keys`);
      this.clearRetry();
    } catch (error) {
      logger.warn("Failed to push settings to server:", error);

      if (!getAuthToken()) return;

      for (const key of keys) this.dirtyKeys.add(key);
      logger.verbose(`Re-queued ${keys.length} keys for retry`);
      this.scheduleRetry();
    }
  }

  async pull(): Promise<void> {
    if (!getDefaultStore().get(syncEnabledAtom) || !getAuthToken()) return;

    if (this.pullPromise) {
      logger.verbose("Pull already in progress, deduplicating");
      return this.pullPromise;
    }
    logger.verbose("Starting settings pull from server");
    this.pullPromise = this.doPull();
    try {
      await this.pullPromise;
    } finally {
      this.pullPromise = null;
    }
  }

  private async doPull(): Promise<void> {
    try {
      const response = await authClient.$fetch(`${SERVER_URL}/api/sync/settings`, {
        method: "GET",
        timeout: REQUEST_TIMEOUT_MS,
      });

      if (response.error) {
        throw new Error(`Server returned error: ${JSON.stringify(response.error)}`);
      }

      const body = response.data as { settings?: ServerSettings } | null;
      if (!getAuthToken()) return;
      const serverSettings = body?.settings;
      if (!serverSettings || typeof serverSettings !== "object") {
        logger.verbose("Server returned no settings or empty response");
        return;
      }

      const serverKeys = Object.keys(serverSettings);
      logger.verbose(`Received ${serverKeys.length} settings from server:`, serverKeys);

      let appliedCount = 0;
      let skippedCount = 0;

      for (const [key, rawEntry] of Object.entries(serverSettings)) {
        const entry = rawEntry as SettingEntry;
        const settingKey = key as SettingKey;
        const serverTime = entry.updatedAt;
        const localTime = this.timestamps[settingKey];

        if (localTime === undefined || serverTime > localTime) {
          const setter = this.atomSetters.get(settingKey);
          if (setter) {
            setter(entry.value);
            logger.verbose(
              `Applied server value for ${settingKey} (server: ${serverTime}, local: ${localTime ?? "none"})`,
            );
            this.timestamps[settingKey] = serverTime;
            appliedCount++;
          } else {
            logger.verbose(`No atom setter registered for ${settingKey}, skipping apply`);
          }
        } else {
          logger.verbose(
            `Kept local value for ${settingKey} (local: ${localTime} >= server: ${serverTime})`,
          );
          skippedCount++;
        }
      }

      saveTimestamps(this.timestamps);
      logger.verbose(
        `Pull complete: ${appliedCount} applied, ${skippedCount} skipped (local was newer)`,
      );
    } catch (error) {
      logger.warn("Failed to pull settings from server:", error);
    }
  }
}

export const settingsSyncManager = new SettingsSyncManager();
