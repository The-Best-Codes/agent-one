import { listen } from "@tauri-apps/api/event";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { atom, getDefaultStore } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { toast } from "sonner";

import {
  adBlockSiteOf,
  BLANK_PAGE_URL,
  BROWSER_TAB_EVENT,
  type BrowserAdBlockStatus,
  type BrowserTabBounds,
  type BrowserLoadError,
  type BrowserNativeState,
  type BrowserTabEvent,
  browserTabHistory,
  cancelBrowserDownload,
  closeBrowserTab,
  configureBrowserAdBlock,
  createBrowserTab,
  isHostOnSite,
  isWebUrl,
  normalizeBrowserUrl,
  setBrowserTabMobile,
} from "@/lib/browser";
import { getFileName } from "@/lib/file-icons";
import { getLogger } from "@/lib/logger";
import { closeTerminalSession, focusTerminalSession } from "@/lib/terminal";

const logger = getLogger(import.meta.url);

export interface SidePanelTab {
  id: string;
  url: string;
  title: string;
  favicon?: string;
  openedByAgent?: boolean;
  subagentCallId?: string;
  commandCallId?: string;
  isTerminal?: boolean;
  terminalCwd?: string;
  filePath?: string;
}

interface BrowserTabState {
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  loadError?: BrowserLoadError | null;
}

interface ChatSidePanel {
  open: boolean;
  size: number | null;
  tabs: SidePanelTab[];
  activeTabId: string | null;
}

const EMPTY_PANEL: ChatSidePanel = { open: false, size: null, tabs: [], activeTabId: null };
const HIDDEN_BOUNDS: BrowserTabBounds = { x: 0, y: 0, width: 1024, height: 768 };

export const sidePanelsAtom = atomWithStorage<Record<string, ChatSidePanel>>(
  "agent-one-side-panels",
  {},
  undefined,
  { getOnInit: true },
);

export const browserTabStatesAtom = atom<Record<string, BrowserTabState>>({});

export const sidePanelWidthAtom = atom(0);

const IDLE_TAB_STATE: BrowserTabState = { loading: false, canGoBack: false, canGoForward: false };

const store = getDefaultStore();

function normalizeTab(value: unknown): SidePanelTab | null {
  if (!value || typeof value !== "object") return null;
  const tab = value as Record<string, unknown>;
  if (typeof tab.id !== "string") return null;
  if (typeof tab.url !== "string") return null;
  return {
    id: tab.id,
    url: tab.url,
    title: typeof tab.title === "string" ? tab.title : "",
    favicon: typeof tab.favicon === "string" ? tab.favicon : undefined,
    openedByAgent: tab.openedByAgent === true ? true : undefined,
    subagentCallId: typeof tab.subagentCallId === "string" ? tab.subagentCallId : undefined,
    commandCallId: typeof tab.commandCallId === "string" ? tab.commandCallId : undefined,
    isTerminal: tab.isTerminal === true ? true : undefined,
    terminalCwd: typeof tab.terminalCwd === "string" ? tab.terminalCwd : undefined,
    filePath: typeof tab.filePath === "string" ? tab.filePath : undefined,
  };
}

export function isBrowserTab(tab: SidePanelTab) {
  return !tab.subagentCallId && !tab.commandCallId && !tab.isTerminal && !tab.filePath;
}

export function normalizeSidePanel(panel: Partial<ChatSidePanel> | undefined): ChatSidePanel {
  if (!panel || typeof panel !== "object") return EMPTY_PANEL;
  const tabs = Array.isArray(panel.tabs)
    ? panel.tabs.map(normalizeTab).filter((tab) => tab !== null)
    : [];
  const activeTabId = tabs.some((tab) => tab.id === panel.activeTabId)
    ? (panel.activeTabId ?? null)
    : null;
  return {
    open: panel.open === true,
    size: typeof panel.size === "number" ? panel.size : null,
    tabs,
    activeTabId,
  };
}

export function getChatSidePanel(chatId: string) {
  return normalizeSidePanel(store.get(sidePanelsAtom)[chatId]);
}

const lastBrowserTabIds = new Map<string, string>();

function getActiveBrowserTabId({ tabs, activeTabId }: ChatSidePanel) {
  return tabs.find((tab) => tab.id === activeTabId && isBrowserTab(tab))?.id;
}

export function getDefaultBrowserTabId(chatId: string) {
  return getActiveBrowserTabId(getChatSidePanel(chatId)) ?? lastBrowserTabIds.get(chatId);
}

function updateChatSidePanel(chatId: string, update: (panel: ChatSidePanel) => ChatSidePanel) {
  const browserTabId = getActiveBrowserTabId(getChatSidePanel(chatId));
  if (browserTabId) lastBrowserTabIds.set(chatId, browserTabId);
  store.set(sidePanelsAtom, (prev) => ({
    ...prev,
    [chatId]: update(normalizeSidePanel(prev[chatId])),
  }));
}

export function findBrowserTab(tabId: string) {
  for (const [chatId, panel] of Object.entries(store.get(sidePanelsAtom))) {
    const tab = normalizeSidePanel(panel).tabs.find((candidate) => candidate.id === tabId);
    if (tab) return { chatId, tab };
  }
  return null;
}

function updateTab(tabId: string, patch: Partial<Omit<SidePanelTab, "id">>) {
  const found = findBrowserTab(tabId);
  if (!found) return;
  updateChatSidePanel(found.chatId, (panel) => ({
    ...panel,
    tabs: panel.tabs.map((tab) => (tab.id === tabId ? { ...tab, ...patch } : tab)),
  }));
}

function setTabState(tabId: string, state: BrowserTabState | null) {
  store.set(browserTabStatesAtom, (prev) => {
    if (!state && !(tabId in prev)) return prev;
    const next = { ...prev };
    if (state) next[tabId] = state;
    else delete next[tabId];
    return next;
  });
}

function createSidePanelTabId() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (byte) => (byte % 36).toString(36)).join("");
}

export function setSidePanelOpen(chatId: string, open: boolean) {
  updateChatSidePanel(chatId, (panel) => ({ ...panel, open }));
}

export function setSidePanelSize(chatId: string, size: number) {
  updateChatSidePanel(chatId, (panel) => ({ ...panel, size }));
}

export function openSidePanelTab(
  chatId: string,
  url: string,
  options: {
    activate?: boolean;
    afterTabId?: string;
    openPanel?: boolean;
    openedByAgent?: boolean;
  } = {},
): SidePanelTab {
  const { activate = true, afterTabId, openPanel = true, openedByAgent } = options;
  const tab: SidePanelTab = {
    id: createSidePanelTabId(),
    url: normalizeBrowserUrl(url),
    title: "",
    openedByAgent: openedByAgent ? true : undefined,
  };
  updateChatSidePanel(chatId, (panel) => {
    const afterIndex = afterTabId ? panel.tabs.findIndex((t) => t.id === afterTabId) : -1;
    const tabs = [...panel.tabs];
    tabs.splice(afterIndex >= 0 ? afterIndex + 1 : tabs.length, 0, tab);
    return {
      ...panel,
      open: openPanel || panel.open,
      tabs,
      activeTabId: activate ? tab.id : panel.activeTabId,
    };
  });
  if (!getDefaultBrowserTabId(chatId)) lastBrowserTabIds.set(chatId, tab.id);
  return tab;
}

function openUniqueTab(
  chatId: string,
  key: "subagentCallId" | "commandCallId" | "filePath",
  value: string,
  title: string,
  activate = true,
) {
  const closed = closedTabs.get(chatId)?.filter(({ tab }) => tab[key] !== value);
  if (closed) closedTabs.set(chatId, closed);
  updateChatSidePanel(chatId, (panel) => {
    const existing = panel.tabs.find((tab) => tab[key] === value);
    const tab = existing ?? {
      id: createSidePanelTabId(),
      url: BLANK_PAGE_URL,
      title,
      [key]: value,
    };
    return {
      ...panel,
      open: true,
      tabs: existing ? panel.tabs : [...panel.tabs, tab],
      activeTabId: activate ? tab.id : panel.activeTabId,
    };
  });
}

export function openSubagentTab(chatId: string, callId: string, title: string) {
  openUniqueTab(chatId, "subagentCallId", callId, title);
}

export function openCommandTab(chatId: string, callId: string, title: string) {
  openUniqueTab(chatId, "commandCallId", callId, title);
}

export function openFileTab(chatId: string, path: string, activate = true) {
  openUniqueTab(chatId, "filePath", path, getFileName(path), activate);
}

export function openTerminalTab(chatId: string, cwd?: string) {
  const tab: SidePanelTab = {
    id: createSidePanelTabId(),
    url: BLANK_PAGE_URL,
    title: "Terminal",
    isTerminal: true,
    terminalCwd: cwd,
  };
  updateChatSidePanel(chatId, (panel) => ({
    ...panel,
    open: true,
    tabs: [...panel.tabs, tab],
    activeTabId: tab.id,
  }));
  focusTerminalSession(tab.id);
}

export function getTerminalTabCwd(tabId: string) {
  return findBrowserTab(tabId)?.tab.terminalCwd;
}

export function setTerminalTabCwd(tabId: string, cwd: string) {
  if (getTerminalTabCwd(tabId) !== cwd) updateTab(tabId, { terminalCwd: cwd });
}

export function activateSidePanelTab(chatId: string, tabId: string) {
  updateChatSidePanel(chatId, (panel) =>
    panel.tabs.some((tab) => tab.id === tabId) ? { ...panel, activeTabId: tabId } : panel,
  );
  if (findBrowserTab(tabId)?.tab.isTerminal) focusTerminalSession(tabId);
}

export function showSidePanelOverview(chatId: string) {
  updateChatSidePanel(chatId, (panel) => ({ ...panel, activeTabId: null }));
}

export function moveSidePanelTab(chatId: string, tabId: string, index: number) {
  updateChatSidePanel(chatId, (panel) => {
    const from = panel.tabs.findIndex((tab) => tab.id === tabId);
    if (from < 0) return panel;
    const tabs = [...panel.tabs];
    const [tab] = tabs.splice(from, 1);
    tabs.splice(Math.max(0, Math.min(index, tabs.length)), 0, tab);
    return { ...panel, tabs };
  });
}

export type BrowserTabSnapshot = {
  src: string;
  width: number;
  height: number;
  background: string;
  capturedAt: number;
};

const tabSnapshots = new Map<string, BrowserTabSnapshot>();

export function getBrowserTabSnapshot(tabId: string) {
  return tabSnapshots.get(tabId) ?? null;
}

export function setBrowserTabSnapshot(tabId: string, snapshot: BrowserTabSnapshot) {
  if (createdWebviews.has(tabId) || isBrowserTabSnoozed(tabId)) tabSnapshots.set(tabId, snapshot);
}

export const MAX_LIVE_BROWSER_TABS = 8;
const IDLE_SNOOZE_MS = 2 * 60 * 60 * 1000;
const RECENT_USE_MS = 60 * 1000;
const SNOOZE_CHECK_MS = 5 * 60 * 1000;

export const snoozedBrowserTabsAtom = atom<ReadonlySet<string>>(new Set<string>());
export const liveBrowserTabCountAtom = atom(0);

const tabLastUsed = new Map<string, number>();
const mountedTabs = new Map<string, number>();
const closingWebviews = new Map<string, Promise<void>>();
let snoozeTimer: ReturnType<typeof setInterval> | null = null;

function setSnoozed(tabId: string, snoozed: boolean) {
  store.set(snoozedBrowserTabsAtom, (prev) => {
    if (prev.has(tabId) === snoozed) return prev;
    const next = new Set(prev);
    if (snoozed) next.add(tabId);
    else next.delete(tabId);
    return next;
  });
}

function syncLiveCount() {
  store.set(liveBrowserTabCountAtom, createdWebviews.size);
}

export function isBrowserTabSnoozed(tabId: string) {
  return store.get(snoozedBrowserTabsAtom).has(tabId);
}

export function touchBrowserTab(tabId: string) {
  tabLastUsed.set(tabId, Date.now());
}

export function setBrowserTabMounted(tabId: string, mounted: boolean) {
  const count = (mountedTabs.get(tabId) ?? 0) + (mounted ? 1 : -1);
  if (count > 0) mountedTabs.set(tabId, count);
  else mountedTabs.delete(tabId);
  if (createdWebviews.has(tabId)) touchBrowserTab(tabId);
}

function canSnooze(tabId: string, now: number) {
  return (
    !mountedTabs.has(tabId) &&
    now - (tabLastUsed.get(tabId) ?? 0) >= RECENT_USE_MS &&
    !downloads.some((download) => download.tabId === tabId && download.status === "downloading")
  );
}

function snoozeOrder(a: string, b: string) {
  const agentA = findBrowserTab(a)?.tab.openedByAgent ? 0 : 1;
  const agentB = findBrowserTab(b)?.tab.openedByAgent ? 0 : 1;
  return agentA - agentB || (tabLastUsed.get(a) ?? 0) - (tabLastUsed.get(b) ?? 0);
}

export function enforceBrowserTabLimit() {
  const now = Date.now();
  const candidates = [...createdWebviews.keys()]
    .filter((tabId) => canSnooze(tabId, now))
    .sort(snoozeOrder);
  const overCap = candidates.slice(0, Math.max(0, createdWebviews.size - MAX_LIVE_BROWSER_TABS));
  const idle = candidates.filter((tabId) => now - (tabLastUsed.get(tabId) ?? 0) >= IDLE_SNOOZE_MS);
  for (const tabId of new Set([...overCap, ...idle])) unloadWebview(tabId, true);
}

function unloadWebview(tabId: string, snooze: boolean) {
  const created = createdWebviews.get(tabId);
  createdWebviews.delete(tabId);
  webviewMobileModes.delete(tabId);
  syncLiveCount();
  setTabState(tabId, null);
  resolveLoadWaiters(tabId);
  setSnoozed(tabId, snooze && !!created);
  if (!created) return;
  const closing = created
    .then(() => closeBrowserTab(tabId))
    .catch((error) => logger.error("Failed to close browser tab:", error))
    .finally(() => {
      if (closingWebviews.get(tabId) === closing) closingWebviews.delete(tabId);
    });
  closingWebviews.set(tabId, closing);
}

function destroyWebview(tabId: string) {
  tabSnapshots.delete(tabId);
  tabLastUsed.delete(tabId);
  unloadWebview(tabId, false);
}

const MAX_CLOSED_TABS = 25;
const closedTabs = new Map<string, { tab: SidePanelTab; index: number }[]>();

function rememberClosedTab(chatId: string, tab: SidePanelTab, index: number) {
  if (tab.url === BLANK_PAGE_URL && isBrowserTab(tab)) return;
  const stack = closedTabs.get(chatId) ?? [];
  stack.push({ tab, index });
  closedTabs.set(chatId, stack.slice(-MAX_CLOSED_TABS));
}

export function hasClosedSidePanelTabs(chatId: string) {
  return (closedTabs.get(chatId)?.length ?? 0) > 0;
}

export function reopenClosedSidePanelTab(chatId: string) {
  const closed = closedTabs.get(chatId)?.pop();
  if (!closed) return;
  const { tab, index } = closed;
  if (tab.subagentCallId) openSubagentTab(chatId, tab.subagentCallId, tab.title);
  else if (tab.commandCallId) openCommandTab(chatId, tab.commandCallId, tab.title);
  else if (tab.isTerminal) openTerminalTab(chatId, tab.terminalCwd);
  else if (tab.filePath) openFileTab(chatId, tab.filePath);
  else openSidePanelTab(chatId, tab.url);
  const { activeTabId } = getChatSidePanel(chatId);
  if (activeTabId) moveSidePanelTab(chatId, activeTabId, index);
}

export function duplicateSidePanelTab(chatId: string, tabId: string) {
  const tab = getChatSidePanel(chatId).tabs.find((candidate) => candidate.id === tabId);
  if (tab && isBrowserTab(tab)) openSidePanelTab(chatId, tab.url, { afterTabId: tabId });
}

export function closeOtherSidePanelTabs(chatId: string, tabId: string) {
  for (const tab of getChatSidePanel(chatId).tabs) {
    if (tab.id !== tabId) closeSidePanelTab(chatId, tab.id);
  }
}

export function closeSidePanelTabsToRight(chatId: string, tabId: string) {
  const { tabs } = getChatSidePanel(chatId);
  const index = tabs.findIndex((tab) => tab.id === tabId);
  if (index < 0) return;
  for (const tab of tabs.slice(index + 1)) closeSidePanelTab(chatId, tab.id);
}

export function toggleSidePanel(chatId: string) {
  setSidePanelOpen(chatId, !getChatSidePanel(chatId).open);
}

export function closeSidePanelTab(chatId: string, tabId: string) {
  const current = getChatSidePanel(chatId);
  const closedIndex = current.tabs.findIndex((tab) => tab.id === tabId);
  if (closedIndex >= 0) rememberClosedTab(chatId, current.tabs[closedIndex], closedIndex);
  updateChatSidePanel(chatId, (panel) => {
    const index = panel.tabs.findIndex((tab) => tab.id === tabId);
    if (index < 0) return panel;
    const tabs = panel.tabs.filter((tab) => tab.id !== tabId);
    const activeTabId =
      panel.activeTabId === tabId
        ? (tabs[index]?.id ?? tabs[index - 1]?.id ?? null)
        : panel.activeTabId;
    return { ...panel, open: panel.open && tabs.length > 0, tabs, activeTabId };
  });
  if (lastBrowserTabIds.get(chatId) === tabId) lastBrowserTabIds.delete(chatId);
  destroyWebview(tabId);
  closeTerminalSession(tabId);
}

export function setBrowserTabUrl(tabId: string, url: string) {
  updateTab(tabId, { url, title: "", favicon: undefined });
}

export function removeChatSidePanel(chatId: string) {
  closedTabs.delete(chatId);
  lastBrowserTabIds.delete(chatId);
  const panel = getChatSidePanel(chatId);
  for (const tab of panel.tabs) {
    destroyWebview(tab.id);
    closeTerminalSession(tab.id);
  }
  store.set(sidePanelsAtom, (prev) => {
    if (!(chatId in prev)) return prev;
    const next = { ...prev };
    delete next[chatId];
    return next;
  });
}

const createdWebviews = new Map<string, Promise<void>>();
const loadWaiters = new Map<string, Set<() => void>>();
let eventsReady: Promise<unknown> | null = null;

function fileName(path: string | undefined) {
  return path?.split(/[\\/]/).pop() || "file";
}

function resolveLoadWaiters(tabId: string) {
  const waiters = loadWaiters.get(tabId);
  loadWaiters.delete(tabId);
  waiters?.forEach((resolve) => resolve());
}

function applyNativeState(tabId: string, state: BrowserNativeState) {
  const found = findBrowserTab(tabId);
  if (!found) return;
  setTabState(tabId, {
    loading: state.loading,
    canGoBack: state.canGoBack,
    canGoForward: state.canGoForward,
    loadError: state.loadError,
  });
  const url = state.loadError?.url ?? state.url;
  const patch: Partial<SidePanelTab> = {};
  if (isWebUrl(url ?? undefined) && url !== found.tab.url) {
    patch.url = url ?? found.tab.url;
    if (hostOf(patch.url) !== hostOf(found.tab.url)) patch.favicon = undefined;
  }
  if (state.title !== null && state.title !== found.tab.title) patch.title = state.title;
  if (Object.keys(patch).length > 0) updateTab(tabId, patch);
  if (!state.loading) resolveLoadWaiters(tabId);
}

function hostOf(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export interface BrowserDownload {
  url: string;
  path?: string;
  tabId: string;
  chatId?: string;
  status: "downloading" | "finished" | "failed" | "canceled";
  startedAt: number;
}

const MAX_DOWNLOADS = 20;
const downloads: BrowserDownload[] = [];
const downloadWaiters = new Set<() => void>();

function recordDownloadStarted(tabId: string, url: string, path: string | undefined) {
  downloads.push({
    url,
    path,
    tabId,
    chatId: findBrowserTab(tabId)?.chatId,
    status: "downloading",
    startedAt: Date.now(),
  });
  downloads.splice(0, Math.max(0, downloads.length - MAX_DOWNLOADS));
}

function downloadKey(download: { url: string; path?: string }) {
  return download.path ?? download.url;
}

function findActiveDownload(matches: (download: BrowserDownload) => boolean) {
  return [...downloads]
    .reverse()
    .find((candidate) => candidate.status === "downloading" && matches(candidate));
}

function updateDownload(key: string, patch: Partial<BrowserDownload>) {
  const download = findActiveDownload((candidate) => downloadKey(candidate) === key);
  if (!download) return;
  Object.assign(download, patch);
  downloadWaiters.forEach((notify) => notify());
}

export function getBrowserDownloads(chatId: string, since = 0) {
  return downloads
    .filter((download) => download.chatId === chatId && download.startedAt >= since)
    .map((download) => ({ ...download }));
}

export function waitForBrowserDownloads(chatId: string, timeoutMs: number) {
  const pending = () =>
    downloads.some((download) => download.chatId === chatId && download.status === "downloading");
  return new Promise<void>((resolve) => {
    if (!pending()) {
      resolve();
      return;
    }
    const done = () => {
      clearTimeout(timer);
      downloadWaiters.delete(check);
      resolve();
    };
    const check = () => {
      if (!pending()) done();
    };
    const timer = setTimeout(done, timeoutMs);
    downloadWaiters.add(check);
  });
}

async function cancelTrackedDownload(key: string) {
  const download = findActiveDownload((candidate) => downloadKey(candidate) === key);
  if (!download) throw new Error("There's no download in progress from that URL.");
  cancelledDownloads.add(key);
  updateDownload(key, { status: "canceled" });
  toast.info(`Canceled download of ${fileName(download.path)}`, {
    id: downloadToastId(key),
    action: null,
  });
  await cancelBrowserDownload(key);
}

export async function cancelDownload(url: string) {
  const download = findActiveDownload((candidate) => candidate.url === url);
  if (!download) throw new Error("There's no download in progress from that URL.");
  await cancelTrackedDownload(downloadKey(download));
}

const cancelledDownloads = new Set<string>();

function downloadToastId(key: string) {
  return `browser-download:${key}`;
}

function showDownloadStarted(key: string, name: string) {
  cancelledDownloads.delete(key);
  const id = downloadToastId(key);
  toast.loading(`Downloading ${name}`, {
    id,
    action: {
      label: "Cancel",
      onClick: (event) => {
        event.preventDefault();
        cancelTrackedDownload(key).catch((error: unknown) => {
          logger.error("Failed to cancel download:", error);
        });
      },
    },
  });
}

function showDownloadFinished(key: string, path: string | undefined, success: boolean) {
  if (cancelledDownloads.delete(key)) return;
  const id = downloadToastId(key);
  const name = fileName(path);
  if (!success) {
    toast.error(`Couldn't download ${name}`, { id, action: null });
    return;
  }
  toast.success(`Downloaded ${name}`, {
    id,
    action: path ? { label: "Show in folder", onClick: () => void revealItemInDir(path) } : null,
  });
}

function handleTabEvent(event: BrowserTabEvent) {
  switch (event.kind) {
    case "state":
      if (event.state) applyNativeState(event.tabId, event.state);
      break;
    case "favicon":
      if (event.favicon) updateTab(event.tabId, { favicon: event.favicon });
      break;
    case "newTab": {
      const found = findBrowserTab(event.tabId);
      if (found && event.url) {
        openSidePanelTab(found.chatId, event.url, { afterTabId: event.tabId });
      }
      break;
    }
    case "closed": {
      const found = findBrowserTab(event.tabId);
      if (found) closeSidePanelTab(found.chatId, event.tabId);
      break;
    }
    case "downloadStarted":
      if (event.url) {
        recordDownloadStarted(event.tabId, event.url, event.path);
        showDownloadStarted(
          downloadKey({ url: event.url, path: event.path }),
          fileName(event.path),
        );
      }
      break;
    case "downloadFinished":
      if (event.url) {
        const success = event.success !== false;
        const key = downloadKey({ url: event.url, path: event.path });
        updateDownload(key, { status: success ? "finished" : "failed" });
        showDownloadFinished(key, event.path, success);
      }
      break;
  }
}

function startTabEvents() {
  eventsReady ??= listen<BrowserTabEvent>(BROWSER_TAB_EVENT, ({ payload }) =>
    handleTabEvent(payload),
  );
  return eventsReady;
}

export type NewTabAction = "browser" | "terminal" | "choose";

export const newTabActionAtom = atomWithStorage<NewTabAction>(
  "agent-one-new-tab-action",
  "choose",
  undefined,
  { getOnInit: true },
);

export const MOBILE_VIEWPORT_MAX_WIDTH = 640;

export type BrowserSiteMode = "auto" | "mobile" | "desktop";

export const browserSiteModeAtom = atomWithStorage<BrowserSiteMode>(
  "agent-one-browser-site-mode",
  "auto",
  undefined,
  { getOnInit: true },
);

export function shouldUseMobileSites(mode: BrowserSiteMode, panelWidth: number) {
  if (mode === "auto") return panelWidth > 0 && panelWidth < MOBILE_VIEWPORT_MAX_WIDTH;
  return mode === "mobile";
}

export function setBrowserSiteMode(chatId: string, mode: BrowserSiteMode) {
  store.set(browserSiteModeAtom, mode);
  setBrowserMobileMode(chatId, shouldUseMobileSites(mode, store.get(sidePanelWidthAtom)));
}

let mobileMode = false;
const webviewMobileModes = new Map<string, boolean>();
const PANEL_WIDTH_WAIT_MS = 250;

function waitForPanelWidth(tabId: string) {
  const found = findBrowserTab(tabId);
  if (!found || !getChatSidePanel(found.chatId).open || store.get(sidePanelWidthAtom) > 0) return;
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      unsubscribe();
      resolve();
    };
    const unsubscribe = store.sub(sidePanelWidthAtom, done);
    const timer = setTimeout(done, PANEL_WIDTH_WAIT_MS);
  });
}

function createWebview(tab: SidePanelTab, bounds: BrowserTabBounds, visible: boolean) {
  const siteMode = store.get(browserSiteModeAtom);
  const width = store.get(sidePanelWidthAtom);
  const mobile =
    siteMode === "auto" && width === 0 ? mobileMode : shouldUseMobileSites(siteMode, width);
  webviewMobileModes.set(tab.id, mobile);
  return createBrowserTab(tab.id, tab.url, bounds, visible, mobile);
}

export function setBrowserMobileMode(chatId: string, mobile: boolean) {
  mobileMode = mobile;
  const visibleTabIds = new Set(getChatSidePanel(chatId).tabs.map((tab) => tab.id));
  for (const [tabId, created] of createdWebviews) {
    void created
      .then(async () => {
        if (webviewMobileModes.get(tabId) === mobile) return;
        webviewMobileModes.set(tabId, mobile);
        await setBrowserTabMobile(tabId, mobile);
        const found = findBrowserTab(tabId);
        if (visibleTabIds.has(tabId) && found && isWebUrl(found.tab.url)) {
          return browserTabHistory(tabId, "reload");
        }
      })
      .catch((error: unknown) => logger.error("Failed to switch browser tab viewport:", error));
  }
}

const AD_BLOCK_STARTUP_WAIT_MS = 3000;

export const adBlockEnabledAtom = atomWithStorage(
  "agent-one-browser-ad-blocking",
  true,
  undefined,
  { getOnInit: true },
);

export const adBlockAllowedSitesAtom = atomWithStorage<string[]>(
  "agent-one-browser-ad-blocking-allowed-sites",
  [],
  undefined,
  { getOnInit: true },
);

let adBlockSync: Promise<BrowserAdBlockStatus | null> | null = null;

function syncAdBlock() {
  const request: Promise<BrowserAdBlockStatus | null> = configureBrowserAdBlock(
    store.get(adBlockEnabledAtom),
    store.get(adBlockAllowedSitesAtom),
  ).catch((error: unknown) => {
    logger.error("Failed to configure ad blocking:", error);
    if (adBlockSync === request) adBlockSync = null;
    return null;
  });
  adBlockSync = request;
  return request;
}

const lateAdBlockSyncs = new WeakSet<Promise<BrowserAdBlockStatus | null>>();

function reloadWhenAdBlockReady(sync: Promise<BrowserAdBlockStatus | null>) {
  if (lateAdBlockSyncs.has(sync)) return;
  lateAdBlockSyncs.add(sync);
  void sync.then((status) => {
    if (status?.ready) reloadWebTabs(isAdBlockingSite);
  });
}

function waitForAdBlock() {
  const sync = adBlockSync ?? syncAdBlock();
  let settled = false;
  void sync.then(() => (settled = true));
  return Promise.race([
    sync,
    new Promise<null>((resolve) =>
      setTimeout(() => {
        if (!settled) reloadWhenAdBlockReady(sync);
        resolve(null);
      }, AD_BLOCK_STARTUP_WAIT_MS),
    ),
  ]);
}

function isAllowedSite(host: string) {
  return store.get(adBlockAllowedSitesAtom).some((site) => isHostOnSite(host, site));
}

export function isAdBlockingSite(url: string) {
  const host = isWebUrl(url) ? adBlockSiteOf(url) : null;
  return store.get(adBlockEnabledAtom) && !!host && !isAllowedSite(host);
}

function reloadWebTabs(predicate: (url: string) => boolean) {
  for (const [tabId, created] of createdWebviews) {
    const found = findBrowserTab(tabId);
    if (!found || !isWebUrl(found.tab.url) || !predicate(found.tab.url)) continue;
    void created
      .then(() => browserTabHistory(tabId, "reload"))
      .catch((error: unknown) => logger.error("Failed to reload browser tab:", error));
  }
}

async function applyAdBlockChange(affects: (url: string) => boolean) {
  const status = await syncAdBlock();
  if (!status) throw new Error("Ad blocking couldn't be turned on. Check your connection.");
  reloadWebTabs(affects);
  return status;
}

export function setAdBlockEnabled(enabled: boolean) {
  store.set(adBlockEnabledAtom, enabled);
  return applyAdBlockChange((url) => {
    const host = adBlockSiteOf(url);
    return !!host && !isAllowedSite(host);
  });
}

export function setAdBlockForSite(url: string, enabled: boolean) {
  const site = adBlockSiteOf(url);
  if (!site) throw new Error(`"${url}" isn't a web address.`);
  store.set(adBlockAllowedSitesAtom, (sites) => {
    if (enabled) return sites.filter((candidate) => !isHostOnSite(site, candidate));
    return [...sites.filter((candidate) => candidate !== site), site].sort();
  });
  return applyAdBlockChange((tabUrl) => {
    const host = adBlockSiteOf(tabUrl);
    return !!host && isHostOnSite(host, site);
  });
}

export function hasBrowserWebview(tabId: string) {
  return createdWebviews.has(tabId);
}

export function ensureBrowserWebview(
  tab: SidePanelTab,
  bounds: BrowserTabBounds = HIDDEN_BOUNDS,
  visible = false,
) {
  let created = createdWebviews.get(tab.id);
  if (!created) {
    setTabState(tab.id, { ...IDLE_TAB_STATE, loading: true });
    setSnoozed(tab.id, false);
    touchBrowserTab(tab.id);
    created = Promise.all([
      startTabEvents(),
      waitForAdBlock(),
      waitForPanelWidth(tab.id),
      closingWebviews.get(tab.id),
    ])
      .then(() => createWebview(tab, bounds, visible))
      .catch((error: unknown) => {
        if (createdWebviews.get(tab.id) === created) {
          createdWebviews.delete(tab.id);
          syncLiveCount();
          setTabState(tab.id, null);
        }
        throw error;
      });
    createdWebviews.set(tab.id, created);
    syncLiveCount();
    snoozeTimer ??= setInterval(enforceBrowserTabLimit, SNOOZE_CHECK_MS);
    enforceBrowserTabLimit();
  }
  return created;
}

export function waitForBrowserTabLoad(tabId: string, timeoutMs: number) {
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      loadWaiters.get(tabId)?.delete(done);
      resolve();
    };
    const timer = setTimeout(done, timeoutMs);
    const waiters = loadWaiters.get(tabId) ?? new Set();
    waiters.add(done);
    loadWaiters.set(tabId, waiters);
  });
}

export function isBrowserTabLoading(tabId: string) {
  return store.get(browserTabStatesAtom)[tabId]?.loading === true;
}

export function getBrowserTabLoadError(tabId: string) {
  return store.get(browserTabStatesAtom)[tabId]?.loadError ?? null;
}

export function getSidePanelTabTitle(tab: SidePanelTab) {
  if (tab.subagentCallId) return `Subagent: ${tab.title}`;
  if (tab.commandCallId) return `Terminal: ${tab.title}`;
  if (tab.title) return tab.title;
  if (tab.url === BLANK_PAGE_URL) return "New tab";
  try {
    return new URL(tab.url).hostname || tab.url;
  } catch {
    return tab.url;
  }
}
