import {
  IconAlertCircle,
  IconBug,
  IconCircleCheck,
  IconDownload,
  IconMap,
  IconRefresh,
  IconSparkles,
} from "@tabler/icons-react";
import { useSetAtom } from "jotai";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router";

import packageJson from "@/../package.json";
import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useUpdate } from "@/contexts/update/update-hooks";
import { AGENT_ONE_BLOG_URL } from "@/lib/constants";
import { tourActiveAtom } from "@/lib/jotai/atoms";
import { RELEASE_POST_URLS } from "@/lib/release-posts";

export function AppUpdates() {
  const {
    updateStatus,
    updateProgress,
    updateVersion,
    updateError,
    updateInstalled,
    isWindows,
    checkForUpdates,
    downloadAndInstallUpdate,
    finishUpdate,
  } = useUpdate();

  const currentVersion = packageJson.version;
  const spinner = <Spinner />;

  const getStatus = (): { icon?: ReactNode; text: string; details?: string } => {
    switch (updateStatus) {
      case "idle":
        return { text: "Updates haven't been checked yet" };
      case "checking":
        return { icon: spinner, text: "Checking for updates..." };
      case "managed-externally":
        return { text: "Updated through your software manager" };
      case "up-to-date":
        return { icon: <IconCircleCheck className="size-4 shrink-0" />, text: "You're up to date" };
      case "available":
        return {
          icon: <IconDownload className="size-4 shrink-0" />,
          text: `Version ${updateVersion} is available`,
        };
      case "downloading":
        return {
          icon: spinner,
          text:
            updateProgress === null
              ? `Downloading version ${updateVersion}...`
              : `Downloading version ${updateVersion}... ${Math.round(updateProgress)}%`,
        };
      case "installing":
        return { icon: spinner, text: `Installing version ${updateVersion}...` };
      case "ready":
        return {
          icon: <IconDownload className="size-4 shrink-0" />,
          text: updateInstalled
            ? `Version ${updateVersion} will be used next time you open AgentOne`
            : isWindows
              ? `Version ${updateVersion} is ready. AgentOne will close while it installs`
              : `Version ${updateVersion} is ready to install`,
        };
      case "error":
        return {
          icon: <IconAlertCircle className="text-destructive size-4 shrink-0" />,
          text: "Update failed",
          details: updateError ?? "Something went wrong while updating",
        };
    }
  };

  const getAction = () => {
    switch (updateStatus) {
      case "idle":
      case "checking":
      case "up-to-date":
        return (
          <Button
            onClick={() => {
              void checkForUpdates();
            }}
            variant="outline"
            size="sm"
            disabled={updateStatus === "checking"}
          >
            {updateStatus === "checking" ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <IconRefresh data-icon="inline-start" />
            )}
            Check for updates
          </Button>
        );

      case "available":
        return (
          <Button
            onClick={() => {
              void downloadAndInstallUpdate();
            }}
            variant="outline"
            size="sm"
          >
            <IconDownload data-icon="inline-start" />
            Update
          </Button>
        );

      case "ready":
        return (
          <Button
            onClick={() => {
              void finishUpdate();
            }}
            variant="outline"
            size="sm"
          >
            {updateInstalled ? (
              <IconRefresh data-icon="inline-start" />
            ) : (
              <IconDownload data-icon="inline-start" />
            )}
            {updateInstalled ? "Restart now" : "Install"}
          </Button>
        );

      case "error":
        return (
          <Button
            onClick={() => {
              void downloadAndInstallUpdate();
            }}
            variant="outline"
            size="sm"
          >
            <IconRefresh data-icon="inline-start" />
            Try again
          </Button>
        );

      default:
        return null;
    }
  };

  const status = getStatus();

  return (
    <div className="flex flex-col items-start justify-between gap-2 md:flex-row md:items-center">
      <div className="flex min-w-0 flex-col">
        <p className="text-sm font-medium tabular-nums">AgentOne {currentVersion}</p>
        {status.details ? (
          <AdaptiveTooltip>
            <AdaptiveTooltipTrigger asChild>
              <p
                tabIndex={0}
                className="text-muted-foreground mt-1 flex w-fit cursor-help items-center gap-1 text-sm"
              >
                {status.icon}
                <span className="underline decoration-dotted underline-offset-4">
                  {status.text}
                </span>
              </p>
            </AdaptiveTooltipTrigger>
            <AdaptiveTooltipContent side="bottom" align="start">
              {status.details}
            </AdaptiveTooltipContent>
          </AdaptiveTooltip>
        ) : (
          <p className="text-muted-foreground mt-1 flex items-center gap-1 text-sm">
            {status.icon}
            {status.text}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {getAction()}
        <Button asChild size="sm">
          <a
            href={RELEASE_POST_URLS[currentVersion] ?? AGENT_ONE_BLOG_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <IconSparkles data-icon="inline-start" />
            What's new
          </a>
        </Button>
      </div>
    </div>
  );
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-foreground underline underline-offset-4"
    >
      {children}
    </a>
  );
}

export function HelpLinks() {
  const setTourActive = useSetAtom(tourActiveAtom);

  return (
    <div className="flex flex-col items-start justify-between gap-2 md:flex-row md:items-center">
      <div className="flex min-w-0 flex-col">
        <p className="text-sm font-medium">Need help?</p>
        <p className="text-muted-foreground mt-1 text-sm">
          Read the <ExternalLink href="https://docs.agent-one.dev/docs">docs</ExternalLink>, ask on{" "}
          <ExternalLink href="https://www.agent-one.dev/discord">Discord</ExternalLink>, or{" "}
          <ExternalLink href="https://github.com/The-Best-Codes/agent-one/issues/new">
            report a bug
          </ExternalLink>
          .
        </p>
      </div>
      <Button asChild variant="outline" size="sm">
        <Link to="/chat" onClick={() => setTourActive(true)}>
          <IconMap data-icon="inline-start" />
          Take the tour
        </Link>
      </Button>
    </div>
  );
}

export function DebugTools() {
  const navigate = useNavigate();

  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-lg">
          <IconBug className="text-muted-foreground size-5" />
        </div>
        <div>
          <p className="leading-none font-medium">Internal Tests</p>
          <p className="text-muted-foreground text-sm">
            Access internal testing tools and utilities.
          </p>
        </div>
      </div>
      <Button onClick={() => navigate("/tests")} size="sm">
        Open Tests
      </Button>
    </div>
  );
}
