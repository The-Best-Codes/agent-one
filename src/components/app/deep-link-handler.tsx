import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrent, onOpenUrl } from "@tauri-apps/plugin-deep-link";
import { platform } from "@tauri-apps/plugin-os";
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import deepLinkSchema from "@/assets/deep-links/schema.json";
import { useChatFunctions } from "@/contexts/chat/chat-hooks";
import { isValidExtensionLinkId } from "@/lib/extensions/manifest";
import { quoteCommand } from "@/lib/extensions/mcpb";
import { getLogger } from "@/lib/logger";
import { getCronInvocation } from "@/lib/scheduled-agents";

const logger = getLogger(import.meta.url);

function getDeepLinkMeta(id: string): { version: number; allowNoVersion: boolean } | null {
  const deepLink = deepLinkSchema.deepLinks.find((dl) => dl.id === id);
  if (!deepLink) return null;
  return {
    version: deepLink.version,
    allowNoVersion: "dangerouslyAllowNoVersion" in deepLink && !!deepLink.dangerouslyAllowNoVersion,
  };
}

interface InstallConfig {
  type?: string;
  command?: string;
  args?: unknown[] | null;
  url?: string;
}

function parseInstallConfig(value: string): InstallConfig {
  try {
    return JSON.parse(value);
  } catch {
    return JSON.parse(decodeURIComponent(value));
  }
}

function quoteInstallArgs(rawArgs: InstallConfig["args"]): string {
  const args = (rawArgs ?? []).filter((arg) => arg != null).map(String);
  const isWindows = platform() === "windows";
  if (isWindows && args.some((arg) => /["\r\n]/.test(arg))) return args.join(" ");
  return quoteCommand(args, isWindows ? "cmd" : "posix");
}

export function DeepLinkHandler() {
  const navigate = useNavigate();
  const { programmaticNewChat } = useChatFunctions();
  const actionsRef = useRef({ navigate, programmaticNewChat });

  useEffect(() => {
    actionsRef.current = { navigate, programmaticNewChat };
  }, [navigate, programmaticNewChat]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;

    const openFiles = () =>
      invoke<string[]>("mcpb_take_opened")
        .then(([path]) => {
          if (!path) return;
          void actionsRef.current.navigate(
            `/extensions?${new URLSearchParams({ mcpb: path }).toString()}`,
            { replace: window.location.pathname === "/extensions" },
          );
        })
        .catch((error) => logger.verbose("Opened files aren't available:", error));

    void listen("mcpb-opened", () => void openFiles()).then((stop) => {
      if (disposed) {
        stop();
        return;
      }
      unlisten = stop;
      void openFiles();
    });

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;

    const setupDeepLink = async () => {
      try {
        const urlsSeenDuringSetup = new Set<string>();
        let loadingCurrentUrl = true;
        unlisten = await onOpenUrl((urls: string[]) => {
          if (!disposed && urls.length > 0) {
            if (loadingCurrentUrl) urlsSeenDuringSetup.add(urls[0]);
            handleDeepLink(urls[0]);
          }
        });
        if (disposed) {
          unlisten();
          return;
        }

        const currentUrls = await getCurrent();
        if (!disposed && currentUrls?.[0] && !urlsSeenDuringSetup.has(currentUrls[0])) {
          handleDeepLink(currentUrls[0]);
        }
        loadingCurrentUrl = false;
        urlsSeenDuringSetup.clear();
      } catch (error) {
        logger.warn("Failed to setup deep link handler:", error);
      }
    };

    const handleDeepLink = (url: string) => {
      try {
        const urlObj = new URL(url);
        const deepLinkId = [urlObj.hostname, urlObj.pathname.replace(/^\/+/, "")]
          .filter(Boolean)
          .join("/");

        const meta = getDeepLinkMeta(deepLinkId);
        if (meta === null) {
          logger.warn(`Deep link ignored: unknown deep link ID "${deepLinkId}" in URL: ${url}`);
          return;
        }

        const versionParam = urlObj.searchParams.get("v");
        if (versionParam === null && !meta.allowNoVersion) {
          logger.warn(`Deep link ignored: missing version parameter (v) in URL: ${url}`);
          return;
        }

        if (versionParam !== null) {
          const urlVersion = parseInt(versionParam, 10);
          if (isNaN(urlVersion)) {
            logger.warn(
              `Deep link ignored: invalid version parameter (v=${versionParam}) in URL: ${url}`,
            );
            return;
          }

          if (urlVersion !== meta.version) {
            logger.warn(
              `Deep link ignored: version mismatch (url: ${urlVersion}, expected: ${meta.version}) for "${deepLinkId}" in URL: ${url}`,
            );
            return;
          }
        }

        logger.verbose(`Deep link "${deepLinkId}" parsed successfully`);

        if (deepLinkId === "new-chat") {
          const message = urlObj.searchParams.get("message");
          const params = new URLSearchParams();
          if (message) {
            params.set("initialMessage", message);
          }
          void actionsRef.current.navigate(
            `/chat${params.size > 0 ? `?${params.toString()}` : ""}`,
          );
        } else if (deepLinkId === "mcp/install") {
          const name = urlObj.searchParams.get("name");
          const configParam = urlObj.searchParams.get("config");
          if (!name || !configParam) {
            logger.warn("Deep link mcp/install missing required name or config parameter");
            return;
          }

          let config: InstallConfig;
          try {
            config = parseInstallConfig(configParam);
          } catch {
            logger.warn("Deep link mcp/install has invalid config JSON");
            return;
          }

          const serverType = config.type === "http" ? "http" : "stdio";
          const params = new URLSearchParams({
            mcpName: name,
            mcpType: serverType,
          });
          if (serverType === "stdio") {
            const command = [config.command, quoteInstallArgs(config.args)]
              .filter(Boolean)
              .join(" ");
            if (command) params.set("mcpCommand", command);
          } else if (config.url) {
            params.set("mcpUrl", config.url);
          }

          const inPlace = window.location.pathname === "/extensions";
          void actionsRef.current.navigate(`/extensions?${params.toString()}`, {
            replace: inPlace,
          });
        } else if (deepLinkId === "extensions/install") {
          const id = urlObj.searchParams.get("id");
          if (!id || !isValidExtensionLinkId(id)) {
            logger.warn("Deep link extensions/install has a missing or invalid id parameter");
            return;
          }

          const inPlace = window.location.pathname === "/extensions";
          void actionsRef.current.navigate(
            `/extensions?${new URLSearchParams({ install: id }).toString()}`,
            { replace: inPlace },
          );
        } else if (deepLinkId === "cron") {
          const id = urlObj.searchParams.get("id");
          if (!id) {
            logger.warn("Cron deep link is missing the required id parameter");
            return;
          }

          void getCronInvocation(id)
            .then((invocation) => {
              if (!invocation) return;
              if (invocation.type === "cron-test") {
                toast(`Cron ${invocation.id} invoked`, {
                  description: `Message: ${invocation.message ?? "No message"}. Delay: ${invocation.delaySeconds} seconds.`,
                });
                return;
              }
              void actionsRef.current.programmaticNewChat({
                message: invocation.prompt,
                modelId: invocation.modelId,
                modelConfig: invocation.modelConfig,
                scheduledAgent: { id: invocation.id, title: invocation.title },
              });
            })
            .catch((error) => {
              logger.error("Failed to handle cron invocation:", error);
            });
        }
      } catch (error) {
        logger.error("Failed to parse deep link URL:", error);
      }
    };

    void setupDeepLink();

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  return null;
}
