import { getDefaultStore } from "jotai";
import { atomWithStorage } from "jotai/utils";

export interface BrowserHistoryEntry {
  id: string;
  url: string;
  title: string;
  favicon?: string;
  visitedAt: number;
}

const MAX_HISTORY_ENTRIES = 2000;

export const browserHistoryAtom = atomWithStorage<BrowserHistoryEntry[]>(
  "agent-one-browser-history",
  [],
  undefined,
  { getOnInit: true },
);

const store = getDefaultStore();
const latestEntryByTab = new Map<string, string>();

function isEntry(value: unknown): value is BrowserHistoryEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Partial<BrowserHistoryEntry>;
  return (
    typeof entry.id === "string" &&
    typeof entry.url === "string" &&
    typeof entry.visitedAt === "number"
  );
}

export function normalizeBrowserHistory(entries: unknown): BrowserHistoryEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries.filter(isEntry).map((entry) => ({
    ...entry,
    title: typeof entry.title === "string" ? entry.title : "",
    favicon: typeof entry.favicon === "string" ? entry.favicon : undefined,
  }));
}

function updateHistory(update: (entries: BrowserHistoryEntry[]) => BrowserHistoryEntry[]) {
  store.set(browserHistoryAtom, (prev) => update(normalizeBrowserHistory(prev)));
}

export function recordBrowserVisit(
  tabId: string,
  visit: { url: string; title: string; favicon?: string },
) {
  updateHistory((entries) => {
    const [latest, ...rest] = entries;
    if (latest?.url === visit.url) {
      latestEntryByTab.set(tabId, latest.id);
      return [{ ...latest, ...visit, visitedAt: Date.now() }, ...rest];
    }
    const entry: BrowserHistoryEntry = { id: crypto.randomUUID(), ...visit, visitedAt: Date.now() };
    latestEntryByTab.set(tabId, entry.id);
    return [entry, ...entries].slice(0, MAX_HISTORY_ENTRIES);
  });
}

export function updateBrowserVisit(
  tabId: string,
  patch: Partial<Pick<BrowserHistoryEntry, "title" | "favicon">>,
) {
  const entryId = latestEntryByTab.get(tabId);
  if (!entryId) return;
  updateHistory((entries) =>
    entries.map((entry) => (entry.id === entryId ? { ...entry, ...patch } : entry)),
  );
}

export function forgetBrowserTabVisits(tabId: string) {
  latestEntryByTab.delete(tabId);
}

export function removeBrowserHistoryEntry(id: string) {
  updateHistory((entries) => entries.filter((entry) => entry.id !== id));
}

export function clearBrowserHistory() {
  latestEntryByTab.clear();
  store.set(browserHistoryAtom, []);
}
