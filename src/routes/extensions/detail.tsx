import {
  IconArrowLeft,
  IconArrowUpRight,
  IconDotsVertical,
  IconLogout,
  IconPuzzleOff,
  IconRefresh,
  IconTrash,
} from "@tabler/icons-react";
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Switch } from "@/components/ui/switch";
import { useUp } from "@/hooks/use-back";
import { mcpLogout } from "@/lib/ai/tools/mcp/oauth";
import { getExtensionPageUrl } from "@/lib/extensions/manifest";
import { getExtensionSourceLabel, getInstalledExtensionMetadata } from "@/lib/extensions/metadata";
import type { McpServerConfig } from "@/lib/settings/types";

import { ExtensionIcon } from "./components/extension-icon";
import { ExtensionSettings, SignInButton } from "./components/extension-settings";
import { ServerStatusDot } from "./components/server-status";
import { getServerStatus } from "./model";
import { UninstallExtensionDialog } from "./uninstall-extension-dialog";
import { useExtensionActions } from "./use-extension-actions";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="min-w-0 text-sm font-medium wrap-anywhere">{children}</dd>
    </div>
  );
}

function OutLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className="hover:text-primary inline-flex max-w-full items-center gap-0.5 underline underline-offset-4"
      target="_blank"
      rel="noopener noreferrer"
    >
      <span className="truncate">{children}</span>
      <IconArrowUpRight className="size-3.5 shrink-0" />
    </a>
  );
}

function ExtensionDetail({ server }: { server: McpServerConfig }) {
  const up = useUp();
  const { loadStates, authStates, updateServer, removeServers, restartServer } =
    useExtensionActions();
  const [showUninstall, setShowUninstall] = useState(false);

  const metadata = getInstalledExtensionMetadata(server);
  const name = server.name || metadata?.displayName || "Custom extension";
  const tagline = metadata?.description;
  const pageUrl = getExtensionPageUrl(server);
  const isWebsite = /^https?:\/\//i.test(metadata?.websiteUrl ?? "");
  const source = getExtensionSourceLabel(metadata);
  const authState = authStates[server.id];
  const status = getServerStatus(loadStates[server.id], authState, server.enabled);
  const showMoreInfo = Boolean(pageUrl || (isWebsite && !metadata?.author));
  const hasFacts = Boolean(
    metadata?.author || metadata?.version || metadata?.badges.length || showMoreInfo,
  );

  return (
    <>
      <header className="flex items-start gap-3">
        {metadata?.iconUrl ? <ExtensionIcon name={name} src={metadata.iconUrl} size="lg" /> : null}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <h2 className="min-w-0 text-xl leading-6 font-semibold wrap-anywhere">{name}</h2>
            {source ? <Badge variant="outline">{source}</Badge> : null}
          </div>
          <div className="text-muted-foreground flex min-w-0 items-center gap-1 text-sm leading-4">
            <ServerStatusDot tone={status.tone} />
            <span className="truncate">
              {status.tone === "ok" ? `${status.label} · ${status.description}` : status.label}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 self-center">
          {server.type === "http" &&
          server.enabled &&
          (authState === "logged-out" || authState === "supports-oauth") ? (
            <SignInButton server={server} />
          ) : null}
          <Switch
            checked={server.enabled}
            aria-label={`Turn ${name} on or off`}
            onCheckedChange={(enabled) => updateServer(server.id, { enabled })}
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon-sm" aria-label="More options">
                <IconDotsVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-max">
              <DropdownMenuGroup>
                {server.enabled ? (
                  <DropdownMenuItem onSelect={() => restartServer(server.id)}>
                    <IconRefresh />
                    Restart
                  </DropdownMenuItem>
                ) : null}
                {server.type === "http" && server.enabled && authState === "logged-in" ? (
                  <DropdownMenuItem onSelect={() => void mcpLogout(server.id, server.name)}>
                    <IconLogout />
                    Sign out
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem variant="destructive" onSelect={() => setShowUninstall(true)}>
                  <IconTrash />
                  Uninstall
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <ExtensionSettings
        server={server}
        overview={
          <div className="flex flex-col gap-6">
            {tagline ? <p className="text-sm wrap-anywhere">{tagline}</p> : null}
            {hasFacts ? (
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                {metadata?.author ? (
                  <Fact label="Made by">
                    {isWebsite && metadata.websiteUrl ? (
                      <OutLink href={metadata.websiteUrl}>{metadata.author}</OutLink>
                    ) : (
                      metadata.author
                    )}
                  </Fact>
                ) : null}
                {metadata?.version ? <Fact label="Version">{metadata.version}</Fact> : null}
                {metadata?.badges.length ? (
                  <Fact label="Categories">
                    <span className="flex flex-wrap gap-1.5">
                      {metadata.badges.map((badge) => (
                        <Badge key={badge} variant="outline" className="max-w-full">
                          <span className="truncate">{badge}</span>
                        </Badge>
                      ))}
                    </span>
                  </Fact>
                ) : null}
                {showMoreInfo ? (
                  <Fact label="More info">
                    <span className="flex flex-col items-start gap-1">
                      {pageUrl ? <OutLink href={pageUrl}>View on agent-one.dev</OutLink> : null}
                      {isWebsite && !metadata?.author && metadata?.websiteUrl ? (
                        <OutLink href={metadata.websiteUrl}>Website</OutLink>
                      ) : null}
                    </span>
                  </Fact>
                ) : null}
              </dl>
            ) : null}
            {!tagline && !hasFacts ? (
              <p className="text-muted-foreground text-sm">
                There aren't any details for this extension.
              </p>
            ) : null}
          </div>
        }
      />

      <UninstallExtensionDialog
        serverName={name}
        open={showUninstall}
        onOpenChange={setShowUninstall}
        onCancel={() => setShowUninstall(false)}
        onConfirm={() => {
          removeServers([server.id]);
          toast.success(`${name} removed`);
          setShowUninstall(false);
          up("/extensions");
        }}
      />
    </>
  );
}

export default function ExtensionDetailRoute() {
  const serverId = useParams()["*"];
  const up = useUp();
  const { servers } = useExtensionActions();
  if (!serverId) return <Navigate replace to="/extensions" />;
  const server = servers.find((item) => item.id === serverId);

  return (
    <>
      <Button asChild variant="outline" size="sm" className="self-start">
        <Link
          to="/extensions"
          onClick={(event) => {
            event.preventDefault();
            up("/extensions");
          }}
        >
          <IconArrowLeft data-icon="inline-start" />
          All extensions
        </Link>
      </Button>
      {server ? (
        <ExtensionDetail key={server.id} server={server} />
      ) : (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconPuzzleOff />
            </EmptyMedia>
            <EmptyTitle>Extension not found</EmptyTitle>
            <EmptyDescription>
              This extension isn't installed anymore, or the link is incorrect.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </>
  );
}
