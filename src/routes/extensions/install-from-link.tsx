import { useSetAtom } from "jotai";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";

import { setMcpOAuthClient } from "@/lib/ai/tools/mcp/oauth";
import { AGENT_ONE_EXTENSIONS_URL } from "@/lib/constants";
import {
  createManifestMetadata,
  type ExtensionManifest,
  ExtensionNotFoundError,
  fetchExtensionManifest,
} from "@/lib/extensions/manifest";
import { getInstalledExtensionMetadata } from "@/lib/extensions/metadata";
import { getLogger } from "@/lib/logger";
import type { McpServerType } from "@/lib/settings/types";

import { InstallDialog, type InstallInitialValues } from "./components/install-dialog";
import { openExtensionIdAtom } from "./model";
import { useExtensionActions } from "./use-extension-actions";

const logger = getLogger(import.meta.url);

export function InstallFromLink() {
  const openExtension = useSetAtom(openExtensionIdAtom);
  const [searchParams, setSearchParams] = useSearchParams();
  const { servers, installServer, restartServer } = useExtensionActions();
  const [manifest, setManifest] = useState<ExtensionManifest>();
  const [initialValues, setInitialValues] = useState<InstallInitialValues>();
  const [installedVersion, setInstalledVersion] = useState<string>();
  const [existingType, setExistingType] = useState<McpServerType>();
  const id = searchParams.get("install");
  const latest = useRef({ servers, openExtension, setSearchParams });

  useEffect(() => {
    latest.current = { servers, openExtension, setSearchParams };
  }, [servers, openExtension, setSearchParams]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    let loading = true;
    const toastId = toast.loading("Getting extension details...");
    const finish = () => {
      loading = false;
      latest.current.setSearchParams(
        (previous) => {
          previous.delete("install");
          return previous;
        },
        { replace: true },
      );
    };

    fetchExtensionManifest(id)
      .then((result) => {
        if (!active) return;
        const existing = latest.current.servers.find((server) => server.id === result.serverId);
        if (
          existing &&
          (!result.extensionVersion ||
            getInstalledExtensionMetadata(existing)?.version === result.extensionVersion)
        ) {
          toast.info(`${existing.name || result.name} is already installed`, { id: toastId });
          finish();
          latest.current.openExtension(existing.id);
          return;
        }
        if (!result.templates.length) {
          toast.error(`${result.name} uses a connection type AgentOne doesn't support yet.`, {
            id: toastId,
          });
          finish();
          return;
        }
        toast.dismiss(toastId);
        setInitialValues(
          existing && {
            name: existing.name,
            timeoutSec: existing.timeoutMs / 1000,
            requiresApproval: existing.requiresApproval,
            fieldValues: existing.installValues,
          },
        );
        setExistingType(existing?.type);
        setInstalledVersion(existing && getInstalledExtensionMetadata(existing)?.version);
        setManifest(result);
        finish();
      })
      .catch((error) => {
        if (!active) return;
        logger.warn("Failed to load extension from link", error);
        toast.error(
          error instanceof ExtensionNotFoundError
            ? "That extension couldn't be found. It may have been removed."
            : "Couldn't load that extension. Check your connection and try again.",
          { id: toastId },
        );
        finish();
      });

    return () => {
      active = false;
      if (loading) toast.dismiss(toastId);
    };
  }, [id]);

  const notes = manifest
    ? [
        manifest.reviewed
          ? undefined
          : "This extension comes from the community and hasn't been reviewed by AgentOne.",
      ].filter((note): note is string => Boolean(note))
    : [];

  const updating = Boolean(initialValues);
  const templates = existingType
    ? [...(manifest?.templates ?? [])].sort(
        (a, b) => Number(b.type === existingType) - Number(a.type === existingType),
      )
    : (manifest?.templates ?? []);

  return (
    <InstallDialog
      installKey={manifest ? `${manifest.id}:${manifest.extensionVersion}` : undefined}
      name={manifest?.name ?? ""}
      details={
        manifest && {
          iconUrl: manifest.iconUrl,
          description: manifest.description,
          author: manifest.author,
          version: manifest.extensionVersion,
          installedVersion,
          websiteUrl: /^https?:\/\//i.test(manifest.websiteUrl ?? "")
            ? manifest.websiteUrl
            : undefined,
          pageUrl: manifest.pageUrl.startsWith(`${AGENT_ONE_EXTENSIONS_URL}/`)
            ? manifest.pageUrl
            : undefined,
        }
      }
      templates={templates}
      notes={notes}
      signInAfterInstall={!updating && manifest?.signIn === "required"}
      updating={updating}
      initialValues={initialValues}
      oauthClient={updating ? undefined : manifest?.oauthClient}
      open={Boolean(manifest)}
      onOpenChange={(open) => {
        if (!open) setManifest(undefined);
      }}
      onInstall={async (result, template, oauthClient, fieldValues) => {
        if (!manifest) return;
        if (oauthClient) {
          try {
            await setMcpOAuthClient(
              manifest.serverId,
              oauthClient.clientId,
              oauthClient.clientSecret,
            );
          } catch (error) {
            logger.error("Failed to save OAuth client", error);
            toast.error("Couldn't save the client ID. You can add it in the extension's settings.");
          }
        }
        const server = installServer(result, {
          id: manifest.serverId,
          metadata: createManifestMetadata(manifest, template),
          template,
          installValues: fieldValues,
        });
        if (updating) restartServer(server.id);
        openExtension(server.id);
      }}
    />
  );
}
