import { openUrl } from "@tauri-apps/plugin-opener";
import { useSetAtom } from "jotai";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { authClient, CLIENT_ID, getAuthToken, setAuthToken } from "@/lib/auth/auth-client";
import { getApiKeyBaseAtom } from "@/lib/jotai/api-key-atoms";
import { getProviderConfigAtom } from "@/lib/jotai/provider-atoms";
import { getLogger } from "@/lib/logger";
import { keyringStorage } from "@/lib/storage/keyring-storage";
import { chatSyncManager } from "@/lib/sync/chat-sync-manager";
import { encryptedSyncManager } from "@/lib/sync/encrypted-sync-manager";
import { settingsSyncManager } from "@/lib/sync/settings-sync-manager";

import {
  type AuthIntent,
  type CustomerState,
  type DeviceFlowState,
  getActivePaidSubscription,
  WebAuthContext,
  type WebAuthUser,
} from "./web-auth-context";

const logger = getLogger(import.meta.url);

const TOKEN_KEY = "agent-one-web-auth-token";
const RESTORE_RETRY_MS = 60_000;
const DEVICE_GRANT_TYPE = "urn:ietf:params:oauth:grant-type:device_code" as const;

function getAuthUrl(verificationUri: string, intent: AuthIntent): string {
  const url = new URL(verificationUri);
  const redirectTo = url.pathname + url.search;
  return `${url.origin}/${intent}?redirectTo=${encodeURIComponent(redirectTo)}`;
}

export const WebAuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const setAgentOneApiKey = useSetAtom(getApiKeyBaseAtom("agent-one"));
  const setAgentOneConfig = useSetAtom(getProviderConfigAtom("agent-one"));

  const [user, setUser] = useState<WebAuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [needsRestore, setNeedsRestore] = useState(false);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [deviceFlow, setDeviceFlow] = useState<DeviceFlowState | null>(null);
  const [customerState, setCustomerState] = useState<CustomerState | null>(null);
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);
  const pollingRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelledRef = useRef(false);
  const loadBillingRef = useRef<((silent?: boolean) => Promise<void>) | null>(null);

  const fetchSession = useCallback(
    async (accessToken: string): Promise<"valid" | "invalid" | "error" | "superseded"> => {
      try {
        setAuthToken(accessToken);
        const { data, error } = await authClient.getSession();
        if (getAuthToken() !== accessToken) return "superseded";
        if (data?.user) {
          setUser({
            id: data.user.id,
            name: data.user.name,
            email: data.user.email,
          });
          void setAgentOneApiKey(accessToken);
          setAgentOneConfig({ enabled: true, headers: {}, models: [] });
          settingsSyncManager.syncNow();
          encryptedSyncManager.syncNow();
          return "valid";
        }
        if (error?.status === 401 || error?.status === 403) {
          setAuthToken(null);
          void setAgentOneApiKey("");
          setAgentOneConfig({ enabled: false, headers: {}, models: [] });
          return "invalid";
        }
        if (error) {
          logger.warn("Session fetch returned error:", error);
          return "error";
        }
        setAuthToken(null);
        return "invalid";
      } catch (error) {
        logger.warn("Failed to fetch session:", error);
        return getAuthToken() === accessToken ? "error" : "superseded";
      }
    },
    [setAgentOneApiKey, setAgentOneConfig],
  );

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const token = await keyringStorage.getItem<string | null>(TOKEN_KEY, null);
        const activeToken = getAuthToken();
        if (token && (!activeToken || activeToken === token)) {
          const result = await fetchSession(token);
          if (result === "superseded") return;
          setNeedsRestore(result === "error");
          if (result === "invalid") {
            await keyringStorage.removeItem(TOKEN_KEY);
          }
        }
      } catch (error) {
        logger.warn("Failed to restore auth session:", error);
      } finally {
        setIsLoading(false);
      }
    };
    void restoreSession();
  }, [fetchSession, restoreAttempt]);

  useEffect(() => {
    if (!needsRestore || user || isSigningIn) return;

    const retry = () => setRestoreAttempt((attempt) => attempt + 1);
    const id = setInterval(retry, RESTORE_RETRY_MS);
    window.addEventListener("online", retry);
    return () => {
      clearInterval(id);
      window.removeEventListener("online", retry);
    };
  }, [needsRestore, user, isSigningIn]);

  useEffect(() => {
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCustomerState(null);
      setBillingError(null);
      setBillingLoading(false);
      return;
    }

    let cancelled = false;

    const loadBilling = async (silent = false) => {
      if (!silent && !customerState) {
        setBillingLoading(true);
      }
      setBillingError(null);

      try {
        const { data, error } = await authClient.customer.state();
        if (cancelled) return;

        if (error) {
          logger.error("Failed to load billing information", error);
          setBillingError("Unable to load billing information.");
          return;
        }

        setCustomerState(data ?? null);
      } catch (error) {
        logger.error("Failed to load billing information", error);
        if (!cancelled) {
          setBillingError("Unable to load billing information.");
        }
      } finally {
        if (!cancelled && (!silent || !customerState)) {
          setBillingLoading(false);
        }
      }
    };

    void loadBilling();
    loadBillingRef.current = loadBilling;

    const id = setInterval(
      () => {
        void loadBilling(true);
      },
      60 * 60 * 1000,
    );

    return () => {
      cancelled = true;
      loadBillingRef.current = null;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const stopPolling = useCallback(() => {
    if (pollingRef.current) {
      clearTimeout(pollingRef.current);
      pollingRef.current = null;
    }
  }, []);

  const pollForToken = useCallback(
    (deviceCode: string, interval: number, expiresAt: number) => {
      let currentInterval = interval;

      const poll = async () => {
        if (cancelledRef.current || Date.now() >= expiresAt) {
          setIsSigningIn(false);
          setDeviceFlow(null);
          return;
        }

        try {
          const { data, error } = await authClient.device.token({
            grant_type: DEVICE_GRANT_TYPE,
            device_code: deviceCode,
            client_id: CLIENT_ID,
          });

          if (data?.access_token) {
            setAuthToken(data.access_token);
            await keyringStorage.setItem(TOKEN_KEY, data.access_token);
            setNeedsRestore((await fetchSession(data.access_token)) === "error");
            setIsSigningIn(false);
            setDeviceFlow(null);
            return;
          }

          if (error) {
            switch (error.error) {
              case "authorization_pending":
                break;
              case "slow_down":
                currentInterval += 5;
                break;
              case "access_denied":
                logger.warn("Device authorization denied by user");
                setIsSigningIn(false);
                setDeviceFlow(null);
                return;
              case "expired_token":
                logger.warn("Device code expired");
                setIsSigningIn(false);
                setDeviceFlow(null);
                return;
              default:
                if (error.status >= 500) {
                  logger.warn("Device token request failed, retrying:", error);
                  break;
                }
                logger.error("Device token error:", error);
                setIsSigningIn(false);
                setDeviceFlow(null);
                return;
            }
          }
        } catch (error) {
          logger.warn("Device token poll failed, retrying:", error);
        }

        pollingRef.current = setTimeout(poll, currentInterval * 1000);
      };

      pollingRef.current = setTimeout(poll, currentInterval * 1000);
    },
    [fetchSession],
  );

  const startSignIn = useCallback(
    async (intent: AuthIntent = "sign-in") => {
      cancelledRef.current = false;
      setIsSigningIn(true);
      stopPolling();

      try {
        const { data, error } = await authClient.device.code({
          client_id: CLIENT_ID,
        });

        if (error || !data) {
          logger.error("Failed to request device code:", error);
          setIsSigningIn(false);
          return;
        }

        const interval = data.interval ?? 5;
        const expiresAt = Date.now() + (data.expires_in ?? 1800) * 1000;

        const authUrl = getAuthUrl(data.verification_uri_complete || data.verification_uri, intent);

        setDeviceFlow({
          userCode: data.user_code,
          authUrl,
          deviceCode: data.device_code,
          expiresAt,
          interval,
        });

        await openUrl(authUrl);

        pollForToken(data.device_code, interval, expiresAt);
      } catch (error) {
        logger.error("Failed to start device sign-in:", error);
        setIsSigningIn(false);
      }
    },
    [stopPolling, pollForToken],
  );

  const cancelSignIn = useCallback(() => {
    cancelledRef.current = true;
    stopPolling();
    setIsSigningIn(false);
    setDeviceFlow(null);
  }, [stopPolling]);

  const signOut = useCallback(async () => {
    setIsSigningOut(true);
    try {
      stopPolling();
      settingsSyncManager.onSignedOut();
      encryptedSyncManager.onSignedOut();
      setAuthToken(null);
      await keyringStorage.removeItem(TOKEN_KEY);
      void setAgentOneApiKey("");
      setAgentOneConfig({ enabled: false, headers: {}, models: [] });
      setUser(null);
      setDeviceFlow(null);
      setIsSigningIn(false);
    } finally {
      setIsSigningOut(false);
    }
  }, [stopPolling, setAgentOneApiKey, setAgentOneConfig]);

  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  useEffect(() => {
    if (!user) return;

    const id = setInterval(
      () => {
        settingsSyncManager.syncNow();
        encryptedSyncManager.syncNow();
      },
      60 * 60 * 1000,
    );

    return () => clearInterval(id);
  }, [user]);

  useEffect(() => {
    if (!user) {
      chatSyncManager.setAccount(null);
      return;
    }
    const paid = customerState
      ? getActivePaidSubscription(customerState) !== null
      : billingError
        ? false
        : null;
    chatSyncManager.setAccount({ userId: user.id, paid });
  }, [user, customerState, billingError]);

  const refreshBilling = useCallback(() => {
    void loadBillingRef.current?.(true);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      isSigningIn,
      isSigningOut,
      deviceFlow,
      customerState,
      billingLoading,
      billingError,
      refreshBilling,
      startSignIn,
      cancelSignIn,
      signOut,
    }),
    [
      user,
      isLoading,
      isSigningIn,
      isSigningOut,
      deviceFlow,
      customerState,
      billingLoading,
      billingError,
      refreshBilling,
      startSignIn,
      cancelSignIn,
      signOut,
    ],
  );

  return <WebAuthContext.Provider value={value}>{children}</WebAuthContext.Provider>;
};
