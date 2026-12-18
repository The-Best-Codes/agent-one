import { useSetAtom } from "jotai";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";

import { stopMcpServer } from "@/lib/ai/tools/mcp";
import { getInstalledValues } from "@/lib/extensions/install";
import {
  installMcpBundle,
  type McpBundle,
  McpBundleError,
  readMcpBundle,
} from "@/lib/extensions/mcpb";
import { getInstalledExtensionMetadata } from "@/lib/extensions/metadata";
import { getLogger } from "@/lib/logger";
import type { McpServerConfig } from "@/lib/settings/types";

import { InstallDialog } from "./components/install-dialog";
import { openExtensionIdAtom } from "./model";
import { useExtensionActions } from "./use-extension-actions";

const logger = getLogger(import.meta.url);

export function InstallFromFile() {
  const openExtension = useSetAtom(openExtensionIdAtom);
  const [searchParams, setSearchParams] = useSearchParams();
  const { servers, installServer, restartServer } = useExtensionActions();
  const [bundle, setBundle] = useState<McpBundle>();
  const path = searchParams.get("mcpb");
  const latest = useRef({ servers, openExtension, setSearchParams });
  const [existing, setExisting] = useState<McpServerConfig>();

  useEffect(() => {
    latest.current = { servers, openExtension, setSearchParams };
  }, [servers, openExtension, setSearchParams]);

  useEffect(() => {
    if (!path) return;
    let active = true;
    const finish = () =>
      latest.current.setSearchParams(
        (previous) => {
          previous.delete("mcpb");
          return previous;
        },
        { replace: true },
      );

    readMcpBundle(path)
      .then((result) => {
        if (!active) return;
        finish();
        const existing = latest.current.servers.find((server) => server.id === result.id);
        if (
          existing &&
          getInstalledExtensionMetadata(existing)?.version === result.metadata.version
        ) {
          toast.info(`${existing.name || result.metadata.displayName} is already installed`);
          latest.current.openExtension(existing.id);
          return;
        }
        setExisting(existing);
        setBundle(result);
      })
      .catch((error) => {
        if (!active) return;
        logger.warn("Failed to open extension file", error);
        toast.error(
          error instanceof McpBundleError ? error.message : "Couldn't open that extension file.",
          { description: error instanceof McpBundleError ? undefined : String(error) },
        );
        finish();
      });

    return () => {
      active = false;
    };
  }, [path]);

  return (
    <InstallDialog
      installKey={bundle ? `${bundle.path}:${bundle.metadata.version}` : undefined}
      name={bundle?.metadata.displayName ?? ""}
      details={
        bundle && {
          iconUrl: bundle.metadata.iconUrl,
          description: bundle.metadata.description,
          author: bundle.metadata.author,
          version: bundle.metadata.version,
          installedVersion: existing && getInstalledExtensionMetadata(existing)?.version,
          websiteUrl: bundle.metadata.websiteUrl,
        }
      }
      templates={bundle ? [bundle.template] : []}
      untrusted
      updating={Boolean(existing)}
      initialValues={bundle && existing && getInstalledValues(existing, [bundle.template])}
      open={Boolean(bundle)}
      onOpenChange={(open) => {
        if (!open) setBundle(undefined);
      }}
      onInstall={(result, template, _oauthClient, fieldValues) => {
        if (!bundle) return;
        const existed = servers.some((server) => server.id === bundle.id);
        const toastId = toast.loading(`${existed ? "Updating" : "Installing"} ${result.name}...`);
        (existed ? stopMcpServer(bundle.id) : Promise.resolve())
          .then(() => installMcpBundle(bundle))
          .then(() => {
            toast.dismiss(toastId);
            const server = installServer(result, {
              id: bundle.id,
              metadata: bundle.metadata,
              template,
              installValues: fieldValues,
            });
            if (existed) restartServer(server.id);
            openExtension(server.id);
          })
          .catch((error) => {
            logger.error("Failed to install extension file", error);
            if (existed) restartServer(bundle.id);
            toast.error(`Couldn't ${existed ? "update" : "install"} ${result.name}`, {
              id: toastId,
              description: error instanceof McpBundleError ? error.message : String(error),
            });
          });
      }}
    />
  );
}
