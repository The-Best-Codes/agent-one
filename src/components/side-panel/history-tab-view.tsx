import { IconHistory, IconSearch, IconWorld, IconX } from "@tabler/icons-react";
import { useAtomValue } from "jotai";
import { useDeferredValue, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import {
  type BrowserHistoryEntry,
  browserHistoryAtom,
  clearBrowserHistory,
  normalizeBrowserHistory,
  removeBrowserHistoryEntry,
} from "@/lib/browser-history";
import { openHistoryEntryInTab, openSidePanelTab, type HistoryPanelTab } from "@/lib/side-panel";

import { Favicon } from "./side-panel-tab-icon";

const dayFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });
const timeFormatter = new Intl.DateTimeFormat(undefined, {
  timeStyle: "short",
});

function dayLabel(timestamp: number) {
  const date = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return dayFormatter.format(date);
}

function groupByDay(entries: BrowserHistoryEntry[]) {
  const groups: { label: string; entries: BrowserHistoryEntry[] }[] = [];
  for (const entry of entries) {
    const label = dayLabel(entry.visitedAt);
    const last = groups.at(-1);
    if (last?.label === label) last.entries.push(entry);
    else groups.push({ label, entries: [entry] });
  }
  return groups;
}

function matches(entry: BrowserHistoryEntry, query: string) {
  return entry.title.toLowerCase().includes(query) || entry.url.toLowerCase().includes(query);
}

function HistoryEntry({
  entry,
  chatId,
  tabId,
}: {
  entry: BrowserHistoryEntry;
  chatId: string;
  tabId: string;
}) {
  const open = (event: React.MouseEvent) => {
    event.preventDefault();
    if (event.metaKey || event.ctrlKey || event.button === 1) {
      openSidePanelTab(chatId, entry.url, {
        afterTabId: tabId,
        activate: false,
      });
    } else {
      openHistoryEntryInTab(chatId, tabId, entry.url);
    }
  };

  return (
    <div className="flex items-center gap-1">
      <Item size="xs" className="min-w-0 flex-1" asChild>
        <a
          href={entry.url}
          onClick={open}
          onAuxClick={(event) => event.button === 1 && open(event)}
        >
          <ItemMedia variant="icon">
            {entry.favicon ? <Favicon src={entry.favicon} className="size-4" /> : <IconWorld />}
          </ItemMedia>
          <ItemContent className="min-w-0">
            <ItemTitle className="w-full truncate">{entry.title || entry.url}</ItemTitle>
            <ItemDescription className="truncate">{entry.url}</ItemDescription>
          </ItemContent>
          <ItemActions>
            <span className="text-muted-foreground text-xs tabular-nums">
              {timeFormatter.format(entry.visitedAt)}
            </span>
          </ItemActions>
        </a>
      </Item>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Remove from history"
        title="Remove from history"
        onClick={() => removeBrowserHistoryEntry(entry.id)}
      >
        <IconX />
      </Button>
    </div>
  );
}

export function HistoryTabView({ chatId, tab }: { chatId: string; tab: HistoryPanelTab }) {
  const history = normalizeBrowserHistory(useAtomValue(browserHistoryAtom));
  const [query, setQuery] = useState("");
  const [clearOpen, setClearOpen] = useState(false);
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const groups = useMemo(
    () =>
      groupByDay(
        deferredQuery ? history.filter((entry) => matches(entry, deferredQuery)) : history,
      ),
    [history, deferredQuery],
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b p-2">
        <InputGroup className="flex-1">
          <InputGroupAddon>
            <IconSearch />
          </InputGroupAddon>
          <InputGroupInput
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search history"
            aria-label="Search history"
            spellCheck={false}
          />
        </InputGroup>
        <Button
          variant="destructive"
          disabled={history.length === 0}
          onClick={() => setClearOpen(true)}
        >
          Clear history
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {groups.length === 0 ? (
          <Empty className="h-full">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconHistory />
              </EmptyMedia>
              <EmptyTitle>{history.length === 0 ? "No history yet" : "No matches"}</EmptyTitle>
              <EmptyDescription>
                {history.length === 0
                  ? "Pages you visit in the side panel show up here."
                  : "Try a different search."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-4">
            {groups.map((group) => (
              <section key={group.label} className="flex flex-col gap-1">
                <h3 className="text-muted-foreground px-2.5 text-xs font-medium">{group.label}</h3>
                <ItemGroup>
                  {group.entries.map((entry) => (
                    <HistoryEntry key={entry.id} entry={entry} chatId={chatId} tabId={tab.id} />
                  ))}
                </ItemGroup>
              </section>
            ))}
          </div>
        )}
      </div>
      <Dialog open={clearOpen} onOpenChange={setClearOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear history</DialogTitle>
            <DialogDescription>
              This deletes every page in your side panel browsing history. Sign-ins and site data
              aren't affected.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClearOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                clearBrowserHistory();
                setClearOpen(false);
              }}
            >
              Clear history
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
