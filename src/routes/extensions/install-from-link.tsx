import { useSetAtom } from "jotai";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";

import { setMcpOAuthClient } from "@/lib/ai/tools/mcp/oauth";
import { type ExtensionInstallTemplate, getInstalledValues } from "@/lib/extensions/install";
import {
  createManifestMetadata,
  type ExtensionManifest,
  ExtensionNotFoundError,
  fetchExtensionManifest,
} from "@/lib/extensions/manifest";
import {
  getInstalledExtensionMetadata,
  getValidPageUrl,
  getValidWebsiteUrl,
} from "@/lib/extensions/metadata";
import { getLogger } from "@/lib/logger";
import type { McpServerConfig } from "@/lib/settings/types";

import { InstallDialog } from "./components/install-dialog";
import { openExtensionIdAtom } from "./model";
import { useExtensionActions } from "./use-extension-actions";

const logger = getLogger(import.meta.url);

export function InstallFromLink() {
  const openExtension = useSetAtom(openExtensionIdAtom);
  const [searchParams, setSearchParams] = useSearchParams();
  const { servers, installServer, restartServer } = useExtensionActions();
  const [manifest, setManifest] = useState<ExtensionManifest>();
  const [existing, setExisting] = useState<McpServerConfig>();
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
        setExisting(existing);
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

  const updating = Boolean(existing);
  const rankTemplate = (template: ExtensionInstallTemplate) =>
    Number(template.id === existing?.installTemplate?.id) * 2 +
    Number(template.type === existing?.type);
  const templates = [...(manifest?.templates ?? [])].sort(
    (a, b) => rankTemplate(b) - rankTemplate(a),
  );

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
          installedVersion: existing && getInstalledExtensionMetadata(existing)?.version,
          websiteUrl: getValidWebsiteUrl(manifest.websiteUrl),
          pageUrl: getValidPageUrl(manifest.pageUrl),
        }
      }
      templates={templates}
      notes={notes}
      signInAfterInstall={!updating && manifest?.signIn === "required"}
      updating={updating}
      initialValues={existing && getInstalledValues(existing, templates)}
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
