import {
  IconChevronDown,
  IconHierarchy3,
  IconLayoutList,
  IconPlayerStopFilled,
  IconTerminal2,
  IconWorld,
  IconX,
} from "@tabler/icons-react";
import { useAtomValue } from "jotai";
import { type ReactNode, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { ScrollArea } from "@/components/ui/scroll-area";
import { type ChatRun, useChatRuns } from "@/hooks/use-chat-runs";
import { useCommandRun } from "@/hooks/use-command-run";
import { useSubagentRun } from "@/hooks/use-subagent-run";
import { BLANK_PAGE_URL, isWebUrl } from "@/lib/browser";
import { formatNumber, truncateText } from "@/lib/intl";
import type { RunStatus } from "@/lib/run-status";
import {
  activateSidePanelTab,
  closeSidePanelTab,
  getSidePanelTabTitle,
  openCommandTab,
  openSidePanelTab,
  openSubagentTab,
  openTerminalTab,
  type SidePanelTab,
  snoozedBrowserTabsAtom,
} from "@/lib/side-panel";
import { cn } from "@/lib/utils";

import { RunStatusText } from "./run-status";
import { SidePanelTabIcon } from "./side-panel-tab-icon";

const VISIBLE_FINISHED_RUNS = 10;

const INTERRUPTED_STATUS: RunStatus = {
  text: "Interrupted",
  label: "Interrupted",
  tone: "neutral",
};

function getTabDescription(tab: SidePanelTab) {
  if (tab.isTerminal) return tab.terminalCwd;
  if (tab.filePath) return tab.filePath;
  if (tab.title && isWebUrl(tab.url)) return new URL(tab.url).host;
}

function getRunCallId(tab: SidePanelTab) {
  return tab.commandCallId ?? tab.subagentCallId;
}

function OverviewItem({
  icon,
  title,
  isTitleMono,
  description,
  isDescriptionMono,
  status,
  statusText,
  actions,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  isTitleMono?: boolean;
  description?: string;
  isDescriptionMono?: boolean;
  status?: ReactNode;
  statusText?: string;
  actions: ReactNode[];
  onClick: () => void;
}) {
  return (
    <div role="listitem" className="relative">
      <Item
        asChild
        size="xs"
        className={cn(
          "hover:bg-muted flex-nowrap text-left",
          actions.length === 1 && "pr-10",
          actions.length === 2 && "pr-17",
        )}
      >
        <button
          type="button"
          title={[title, description, statusText].filter(Boolean).join("\n")}
          onClick={onClick}
        >
          <ItemMedia variant="icon">{icon}</ItemMedia>
          <ItemContent className="min-w-0">
            <ItemTitle className="max-w-full">
              <span className={cn("truncate", isTitleMono && "font-mono text-xs")}>{title}</span>
            </ItemTitle>
            {description && (
              <ItemDescription
                className={cn("line-clamp-1 break-all", isDescriptionMono && "font-mono")}
              >
                {description}
              </ItemDescription>
            )}
          </ItemContent>
          {status}
        </button>
      </Item>
      {actions.length > 0 && (
        <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
          {actions}
        </div>
      )}
    </div>
  );
}

function CloseTabButton({
  chatId,
  tab,
  title,
}: {
  chatId: string;
  tab: SidePanelTab;
  title: string;
}) {
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      aria-label={`Close ${title}`}
      title="Close tab"
      onClick={() => closeSidePanelTab(chatId, tab.id)}
    >
      <IconX />
    </Button>
  );
}

function OverviewTabItem({ chatId, tab }: { chatId: string; tab: SidePanelTab }) {
  const isSnoozed = useAtomValue(snoozedBrowserTabsAtom).has(tab.id);
  const title = getSidePanelTabTitle(tab);

  return (
    <OverviewItem
      icon={<SidePanelTabIcon tab={tab} isSnoozed={isSnoozed} className="size-4" />}
      title={title}
      description={getTabDescription(tab)}
      actions={[<CloseTabButton key="close" chatId={chatId} tab={tab} title={title} />]}
      onClick={() => activateSidePanelTab(chatId, tab.id)}
    />
  );
}

function OverviewRunItem({
  chatId,
  run,
  tab,
  status,
  startedAt,
  onStop,
}: RunItemProps & {
  status: RunStatus;
  startedAt: number | undefined;
  onStop: (() => void) | undefined;
}) {
  const isCommand = run.kind === "command";
  const RunIcon = isCommand ? IconTerminal2 : IconHierarchy3;
  const shownStatus = !run.isRunning && status.tone === "running" ? INTERRUPTED_STATUS : status;

  const open = () => {
    if (tab) return activateSidePanelTab(chatId, tab.id);
    const openTab = isCommand ? openCommandTab : openSubagentTab;
    openTab(chatId, run.callId, truncateText(run.title, 96, "..."));
  };

  return (
    <OverviewItem
      icon={<RunIcon />}
      title={run.title}
      isTitleMono={isCommand && !run.description}
      description={run.description}
      isDescriptionMono={isCommand}
      status={<RunStatusText status={shownStatus} startedAt={startedAt} />}
      statusText={shownStatus.text}
      actions={[
        run.isRunning && onStop && (
          <Button
            key="stop"
            variant="destructive"
            size="icon-xs"
            aria-label={`Stop ${run.title}`}
            title={`Stop ${run.kind}`}
            onClick={onStop}
          >
            <IconPlayerStopFilled />
          </Button>
        ),
        tab && <CloseTabButton key="close" chatId={chatId} tab={tab} title={run.title} />,
      ].filter(Boolean)}
      onClick={open}
    />
  );
}

interface RunItemProps {
  chatId: string;
  run: ChatRun;
  tab: SidePanelTab | undefined;
}

function OverviewCommandItem(props: RunItemProps) {
  const { status, startedAt, controls } = useCommandRun(props.run.part);
  return (
    <OverviewRunItem {...props} status={status} startedAt={startedAt} onStop={controls?.onStop} />
  );
}

function OverviewSubagentItem(props: RunItemProps) {
  const { status, startedAt, controls } = useSubagentRun(props.run.part);
  return (
    <OverviewRunItem {...props} status={status} startedAt={startedAt} onStop={controls?.onStop} />
  );
}

function OverviewSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-muted-foreground px-2.5 text-xs font-medium">{title}</h3>
      <ItemGroup aria-label={title}>{children}</ItemGroup>
    </section>
  );
}

export function OverviewTabView({ chatId, tabs }: { chatId: string; tabs: SidePanelTab[] }) {
  const [showAllFinished, setShowAllFinished] = useState(false);
  const runs = useChatRuns(chatId);
  const runCallIds = new Set(runs.map((run) => run.callId));
  const tabsByCallId = new Map(
    tabs.flatMap((tab) => {
      const callId = getRunCallId(tab);
      return callId ? [[callId, tab] as const] : [];
    }),
  );
  const plainTabs = tabs.filter((tab) => {
    const callId = getRunCallId(tab);
    return !callId || !runCallIds.has(callId);
  });
  const runningRuns = runs.filter((run) => run.isRunning);
  const finishedRuns = runs.filter((run) => !run.isRunning).reverse();
  const hiddenCount = showAllFinished
    ? 0
    : Math.max(0, finishedRuns.length - VISIBLE_FINISHED_RUNS);
  const shownRuns = [...runningRuns, ...finishedRuns.slice(0, finishedRuns.length - hiddenCount)];

  if (tabs.length === 0 && runs.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconLayoutList />
          </EmptyMedia>
          <EmptyTitle>No open tabs</EmptyTitle>
          <EmptyDescription>Browse the web or run commands next to your chat.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row flex-wrap justify-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => openSidePanelTab(chatId, BLANK_PAGE_URL)}
          >
            <IconWorld data-icon="inline-start" />
            New tab
          </Button>
          <Button variant="outline" size="sm" onClick={() => openTerminalTab(chatId)}>
            <IconTerminal2 data-icon="inline-start" />
            New terminal
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <ScrollArea className="min-h-0 flex-1" viewportClassName="[&>div]:block!">
      <div className="flex flex-col gap-4 p-2">
        {plainTabs.length > 0 && (
          <OverviewSection title="Tabs">
            {plainTabs.map((tab) => (
              <OverviewTabItem key={tab.id} chatId={chatId} tab={tab} />
            ))}
          </OverviewSection>
        )}
        {runs.length > 0 && (
          <OverviewSection title="Runs">
            {shownRuns.map((run) => {
              const RunItem = run.kind === "command" ? OverviewCommandItem : OverviewSubagentItem;
              return (
                <RunItem
                  key={run.key}
                  chatId={chatId}
                  run={run}
                  tab={tabsByCallId.get(run.callId)}
                />
              );
            })}
            {hiddenCount > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setShowAllFinished(true)}>
                Show {formatNumber(hiddenCount)} older
                <IconChevronDown data-icon="inline-end" />
              </Button>
            )}
          </OverviewSection>
        )}
      </div>
    </ScrollArea>
  );
}
