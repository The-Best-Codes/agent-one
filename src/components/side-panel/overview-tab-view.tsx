import { IconLayoutList, IconTerminal2, IconWorld, IconX } from "@tabler/icons-react";
import { useAtomValue } from "jotai";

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
import { BLANK_PAGE_URL, isWebUrl } from "@/lib/browser";
import {
  activateSidePanelTab,
  closeSidePanelTab,
  getSidePanelTabTitle,
  openSidePanelTab,
  openTerminalTab,
  type SidePanelTab,
  snoozedBrowserTabsAtom,
} from "@/lib/side-panel";

import { SidePanelTabIcon } from "./side-panel-tab-icon";

function getTabDescription(tab: SidePanelTab) {
  if (tab.isTerminal) return tab.terminalCwd;
  if (tab.title && isWebUrl(tab.url)) return new URL(tab.url).host;
}

function OverviewTabItem({ chatId, tab }: { chatId: string; tab: SidePanelTab }) {
  const isSnoozed = useAtomValue(snoozedBrowserTabsAtom).has(tab.id);
  const title = getSidePanelTabTitle(tab);
  const description = getTabDescription(tab);

  return (
    <div role="listitem" className="relative">
      <Item asChild size="xs" className="hover:bg-muted pr-10 text-left">
        <button
          type="button"
          title={description ? `${title}\n${description}` : title}
          onClick={() => activateSidePanelTab(chatId, tab.id)}
        >
          <ItemMedia>
            <SidePanelTabIcon tab={tab} isSnoozed={isSnoozed} className="size-4" />
          </ItemMedia>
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
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={`Close ${title}`}
        title="Close tab"
        className="absolute top-1/2 right-2 -translate-y-1/2"
        onClick={() => closeSidePanelTab(chatId, tab.id)}
      >
        <IconX />
      </Button>
    </div>
  );
}

export function OverviewTabView({ chatId, tabs }: { chatId: string; tabs: SidePanelTab[] }) {
  if (tabs.length === 0) {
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
      <ItemGroup aria-label="Open tabs" className="p-2">
        {tabs.map((tab) => (
          <OverviewTabItem key={tab.id} chatId={chatId} tab={tab} />
        ))}
      </ItemGroup>
    </ScrollArea>
  );
}
