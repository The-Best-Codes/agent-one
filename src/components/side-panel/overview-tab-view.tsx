import {
  IconHierarchy3,
  IconLayoutList,
  IconPlayerStop,
  IconTerminal2,
  IconWorld,
  IconX,
} from "@tabler/icons-react";
import { useAtomValue } from "jotai";
import type { ReactNode } from "react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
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
import { Spinner } from "@/components/ui/spinner";
import { type ChatRun, useChatRuns } from "@/hooks/use-chat-runs";
import { useCommandRun } from "@/hooks/use-command-run";
import { useSubagentRun } from "@/hooks/use-subagent-run";
import { BLANK_PAGE_URL, isWebUrl } from "@/lib/browser";
import { formatNumber, truncateText } from "@/lib/intl";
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

import { SidePanelTabIcon } from "./side-panel-tab-icon";

function getTabDescription(tab: SidePanelTab) {
  if (tab.isTerminal) return tab.terminalCwd;
  if (tab.title && isWebUrl(tab.url)) return new URL(tab.url).host;
}

function OverviewItem({
  icon,
  title,
  description,
  onClick,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <div role="listitem" className="relative">
      <Item asChild size="xs" className={cn("hover:bg-muted text-left", children && "pr-16")}>
        <button
          type="button"
          title={description ? `${title}\n${description}` : title}
          onClick={onClick}
        >
          <ItemMedia>{icon}</ItemMedia>
          <ItemContent className="min-w-0">
            <ItemTitle className="max-w-full">
              <span className="truncate">{title}</span>
            </ItemTitle>
            {description && (
              <ItemDescription className="line-clamp-1 break-all">{description}</ItemDescription>
            )}
          </ItemContent>
        </button>
      </Item>
      {children && (
        <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
          {children}
        </div>
      )}
    </div>
  );
}

function StopButton({ run, onStop }: { run: ChatRun; onStop: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      aria-label={`Stop ${run.title}`}
      title={`Stop ${run.kind}`}
      onClick={onStop}
    >
      <IconPlayerStop />
    </Button>
  );
}

function StopCommandButton({ run }: { run: ChatRun }) {
  const { controls } = useCommandRun(run.part);
  return controls && <StopButton run={run} onStop={controls.onStop} />;
}

function StopSubagentButton({ run }: { run: ChatRun }) {
  const { controls } = useSubagentRun(run.part);
  return controls && <StopButton run={run} onStop={controls.onStop} />;
}

function StopRunButton({ run }: { run: ChatRun }) {
  return run.kind === "command" ? (
    <StopCommandButton run={run} />
  ) : (
    <StopSubagentButton run={run} />
  );
}

function OverviewTabItem({
  chatId,
  tab,
  run,
}: {
  chatId: string;
  tab: SidePanelTab;
  run: ChatRun | undefined;
}) {
  const isSnoozed = useAtomValue(snoozedBrowserTabsAtom).has(tab.id);
  const title = getSidePanelTabTitle(tab);

  return (
    <OverviewItem
      icon={
        run?.isRunning ? (
          <Spinner />
        ) : (
          <SidePanelTabIcon tab={tab} isSnoozed={isSnoozed} className="size-4" />
        )
      }
      title={title}
      description={getTabDescription(tab)}
      onClick={() => activateSidePanelTab(chatId, tab.id)}
    >
      {run?.isRunning && <StopRunButton run={run} />}
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Close ${title}`}
        title="Close tab"
        onClick={() => closeSidePanelTab(chatId, tab.id)}
      >
        <IconX />
      </Button>
    </OverviewItem>
  );
}

function OverviewRunItem({ chatId, run }: { chatId: string; run: ChatRun }) {
  const RunIcon = run.kind === "command" ? IconTerminal2 : IconHierarchy3;
  const openTab = run.kind === "command" ? openCommandTab : openSubagentTab;

  return (
    <OverviewItem
      icon={run.isRunning ? <Spinner /> : <RunIcon className="size-4" />}
      title={run.title}
      description={run.description}
      onClick={() => openTab(chatId, run.callId, truncateText(run.title, 96, "..."))}
    >
      {run.isRunning && <StopRunButton run={run} />}
    </OverviewItem>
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
  const runs = useChatRuns(chatId);
  const runsByCallId = new Map(runs.map((run) => [run.callId, run]));
  const openCallIds = new Set(tabs.map((tab) => tab.commandCallId ?? tab.subagentCallId));
  const closedRuns = runs.filter((run) => !openCallIds.has(run.callId));
  const runningRuns = closedRuns.filter((run) => run.isRunning);
  const finishedRuns = closedRuns.filter((run) => !run.isRunning).reverse();

  if (tabs.length === 0 && closedRuns.length === 0) {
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
        {tabs.length > 0 && (
          <OverviewSection title="Open">
            {tabs.map((tab) => (
              <OverviewTabItem
                key={tab.id}
                chatId={chatId}
                tab={tab}
                run={runsByCallId.get(tab.commandCallId ?? tab.subagentCallId ?? "")}
              />
            ))}
          </OverviewSection>
        )}
        {runningRuns.length > 0 && (
          <OverviewSection title="Running">
            {runningRuns.map((run) => (
              <OverviewRunItem key={run.callId} chatId={chatId} run={run} />
            ))}
          </OverviewSection>
        )}
        {finishedRuns.length > 0 && (
          <Accordion type="single" collapsible>
            <AccordionItem value="finished">
              <AccordionTrigger className="text-muted-foreground px-2.5 py-0 text-xs">
                Finished ({formatNumber(finishedRuns.length)})
              </AccordionTrigger>
              <AccordionContent className="pt-1 pb-0">
                <ItemGroup aria-label="Finished">
                  {finishedRuns.map((run) => (
                    <OverviewRunItem key={run.callId} chatId={chatId} run={run} />
                  ))}
                </ItemGroup>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}
      </div>
    </ScrollArea>
  );
}
