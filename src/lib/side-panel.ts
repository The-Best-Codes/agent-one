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
import {
  forgetBrowserTabVisits,
  recordBrowserVisit,
  updateBrowserVisit,
} from "@/lib/browser-history";
import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

export interface BrowserPanelTab {
  id: string;
  type: "browser";
  url: string;
  title: string;
  favicon?: string;
}

interface BrowserTabState {
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
}

export interface HistoryPanelTab {
  id: string;
  type: "history";
}

export type SidePanelTab = BrowserPanelTab | HistoryPanelTab;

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
  if (tab.type === "history") return { id: tab.id, type: "history" };
  if (tab.type !== "browser" || typeof tab.url !== "string") return null;
  return {
    id: tab.id,
    type: "browser",
    url: tab.url,
    title: typeof tab.title === "string" ? tab.title : "",
    favicon: typeof tab.favicon === "string" ? tab.favicon : undefined,
  };
}

export function normalizeSidePanel(panel: Partial<ChatSidePanel> | undefined): ChatSidePanel {
  if (!panel || typeof panel !== "object") return EMPTY_PANEL;
  const tabs = Array.isArray(panel.tabs)
    ? panel.tabs.map(normalizeTab).filter((tab) => tab !== null)
    : [];
  const activeTabId = tabs.some((tab) => tab.id === panel.activeTabId)
    ? (panel.activeTabId ?? null)
    : (tabs[0]?.id ?? null);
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

function updateChatSidePanel(chatId: string, update: (panel: ChatSidePanel) => ChatSidePanel) {
  store.set(sidePanelsAtom, (prev) => ({
    ...prev,
    [chatId]: update(normalizeSidePanel(prev[chatId])),
  }));
}

export function findBrowserTab(tabId: string) {
  for (const [chatId, panel] of Object.entries(store.get(sidePanelsAtom))) {
    const tab = normalizeSidePanel(panel).tabs.find((candidate) => candidate.id === tabId);
    if (tab) return tab.type === "browser" ? { chatId, tab } : null;
  }
  return null;
}

function updateTab(tabId: string, patch: Partial<Omit<BrowserPanelTab, "id" | "type">>) {
  const found = findBrowserTab(tabId);
  if (!found) return;
  updateChatSidePanel(found.chatId, (panel) => ({
    ...panel,
    tabs: panel.tabs.map((tab) =>
      tab.id === tabId && tab.type === "browser" ? { ...tab, ...patch } : tab,
    ),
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
  updateChatSidePanel(chatId, (panel) => {
    if (open && panel.tabs.length === 0) {
      const tab: BrowserPanelTab = {
        id: createSidePanelTabId(),
        type: "browser",
        url: BLANK_PAGE_URL,
        title: "",
      };
      return { ...panel, open, tabs: [tab], activeTabId: tab.id };
    }
    return { ...panel, open };
  });
}

export function setSidePanelSize(chatId: string, size: number) {
  updateChatSidePanel(chatId, (panel) => ({ ...panel, size }));
}

export function openSidePanelTab(
  chatId: string,
  url: string,
  options: { activate?: boolean; afterTabId?: string; openPanel?: boolean } = {},
): BrowserPanelTab {
  const { activate = true, afterTabId, openPanel = true } = options;
  const tab: BrowserPanelTab = {
    id: createSidePanelTabId(),
    type: "browser",
    url: normalizeBrowserUrl(url),
    title: "",
  };
  updateChatSidePanel(chatId, (panel) => {
    const afterIndex = afterTabId ? panel.tabs.findIndex((t) => t.id === afterTabId) : -1;
    const tabs = [...panel.tabs];
    tabs.splice(afterIndex >= 0 ? afterIndex + 1 : tabs.length, 0, tab);
    return {
      ...panel,
      open: openPanel || panel.open,
      tabs,
      activeTabId: activate || !panel.activeTabId ? tab.id : panel.activeTabId,
    };
  });
  return tab;
}

export function activateSidePanelTab(chatId: string, tabId: string) {
  updateChatSidePanel(chatId, (panel) =>
    panel.tabs.some((tab) => tab.id === tabId) ? { ...panel, activeTabId: tabId } : panel,
  );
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

function destroyWebview(tabId: string) {
  const created = createdWebviews.get(tabId);
  createdWebviews.delete(tabId);
  setTabState(tabId, null);
  resolveLoadWaiters(tabId);
  recordedUrls.delete(tabId);
  forgetBrowserTabVisits(tabId);
  if (created) {
    void created
      .then(() => closeBrowserTab(tabId))
      .catch((error) => logger.error("Failed to close browser tab:", error));
  }
}

const MAX_CLOSED_TABS = 25;
const closedTabs = new Map<string, { url: string; index: number }[]>();

function rememberClosedTab(chatId: string, tab: SidePanelTab, index: number) {
  if (tab.type !== "browser" || tab.url === BLANK_PAGE_URL) return;
  const stack = closedTabs.get(chatId) ?? [];
  stack.push({ url: tab.url, index });
  closedTabs.set(chatId, stack.slice(-MAX_CLOSED_TABS));
}

export function hasClosedSidePanelTabs(chatId: string) {
  return (closedTabs.get(chatId)?.length ?? 0) > 0;
}

export function reopenClosedSidePanelTab(chatId: string) {
  const closed = closedTabs.get(chatId)?.pop();
  if (!closed) return;
  const tab = openSidePanelTab(chatId, closed.url);
  moveSidePanelTab(chatId, tab.id, closed.index);
}

export function duplicateSidePanelTab(chatId: string, tabId: string) {
  const tab = getChatSidePanel(chatId).tabs.find((candidate) => candidate.id === tabId);
  if (tab?.type === "browser") openSidePanelTab(chatId, tab.url, { afterTabId: tabId });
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

export function openSidePanelHistory(chatId: string) {
  const existing = getChatSidePanel(chatId).tabs.find((tab) => tab.type === "history");
  if (existing) {
    updateChatSidePanel(chatId, (panel) => ({ ...panel, open: true, activeTabId: existing.id }));
    return;
  }
  const tab: HistoryPanelTab = { id: createSidePanelTabId(), type: "history" };
  updateChatSidePanel(chatId, (panel) => ({
    ...panel,
    open: true,
    tabs: [...panel.tabs, tab],
    activeTabId: tab.id,
  }));
}

export function openHistoryEntryInTab(chatId: string, tabId: string, url: string) {
  updateChatSidePanel(chatId, (panel) => ({
    ...panel,
    tabs: panel.tabs.map((tab) =>
      tab.id === tabId ? { id: tab.id, type: "browser", url, title: "" } : tab,
    ),
  }));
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
  destroyWebview(tabId);
}

export function setBrowserTabUrl(tabId: string, url: string) {
  updateTab(tabId, { url, title: "", favicon: undefined });
}

export function removeChatSidePanel(chatId: string) {
  closedTabs.delete(chatId);
  const panel = getChatSidePanel(chatId);
  for (const tab of panel.tabs) destroyWebview(tab.id);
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

const recordedUrls = new Map<string, string>();

function recordVisit(tab: BrowserPanelTab, url: string, title: string | null) {
  if (recordedUrls.get(tab.id) === url) {
    if (title) updateBrowserVisit(tab.id, { title });
    return;
  }
  recordedUrls.set(tab.id, url);
  recordBrowserVisit(tab.id, {
    url,
    title: title ?? "",
    favicon: hostOf(url) === hostOf(tab.url) ? tab.favicon : undefined,
  });
}

function applyNativeState(tabId: string, state: BrowserNativeState) {
  const found = findBrowserTab(tabId);
  if (!found) return;
  setTabState(tabId, {
    loading: state.loading,
    canGoBack: state.canGoBack,
    canGoForward: state.canGoForward,
  });
  const patch: Partial<BrowserPanelTab> = {};
  if (isWebUrl(state.url ?? undefined) && state.url !== found.tab.url) {
    patch.url = state.url ?? found.tab.url;
    if (hostOf(patch.url) !== hostOf(found.tab.url)) patch.favicon = undefined;
  }
  if (state.title !== null && state.title !== found.tab.title) patch.title = state.title;
  if (Object.keys(patch).length > 0) updateTab(tabId, patch);
  if (isWebUrl(state.url ?? undefined)) recordVisit(found.tab, state.url ?? "", state.title);
  if (!state.loading) resolveLoadWaiters(tabId);
}

function hostOf(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

const cancelledDownloads = new Set<string>();

function downloadToastId(url: string) {
  return `browser-download:${url}`;
}

function showDownloadStarted(url: string, name: string) {
  cancelledDownloads.delete(url);
  const id = downloadToastId(url);
  toast.loading(`Downloading ${name}`, {
    id,
    action: {
      label: "Cancel",
      onClick: (event) => {
        event.preventDefault();
        cancelledDownloads.add(url);
        toast.info(`Canceled download of ${name}`, { id, action: null });
        cancelBrowserDownload(url).catch((error: unknown) => {
          logger.error("Failed to cancel download:", error);
        });
      },
    },
  });
}

function showDownloadFinished(url: string, path: string | undefined, success: boolean) {
  if (cancelledDownloads.delete(url)) return;
  const id = downloadToastId(url);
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
      if (event.favicon) {
        updateTab(event.tabId, { favicon: event.favicon });
        updateBrowserVisit(event.tabId, { favicon: event.favicon });
      }
      break;
    case "newTab": {
      const found = findBrowserTab(event.tabId);
      if (found && event.url) {
        openSidePanelTab(found.chatId, event.url, { afterTabId: event.tabId });
      }
      break;
    }
    case "downloadStarted":
      if (event.url) showDownloadStarted(event.url, fileName(event.path));
      break;
    case "downloadFinished":
      if (event.url) showDownloadFinished(event.url, event.path, event.success !== false);
      break;
  }
}

function startTabEvents() {
  eventsReady ??= listen<BrowserTabEvent>(BROWSER_TAB_EVENT, ({ payload }) =>
    handleTabEvent(payload),
  );
  return eventsReady;
}

export const MOBILE_VIEWPORT_MAX_WIDTH = 640;

export const mobileViewportEnabledAtom = atomWithStorage(
  "agent-one-browser-mobile-viewport",
  true,
  undefined,
  { getOnInit: true },
);

let mobileMode = false;

export function setBrowserMobileMode(chatId: string, mobile: boolean) {
  if (mobile === mobileMode) return;
  mobileMode = mobile;
  const visibleTabIds = new Set(getChatSidePanel(chatId).tabs.map((tab) => tab.id));
  for (const [tabId, created] of createdWebviews) {
    void created
      .then(() => setBrowserTabMobile(tabId, mobile))
      .then(() => {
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
  tab: BrowserPanelTab,
  bounds: BrowserTabBounds = HIDDEN_BOUNDS,
  visible = false,
) {
  let created = createdWebviews.get(tab.id);
  if (!created) {
    setTabState(tab.id, { ...IDLE_TAB_STATE, loading: true });
    created = Promise.all([startTabEvents(), waitForAdBlock()])
      .then(() => createBrowserTab(tab.id, tab.url, bounds, visible, mobileMode))
      .catch((error: unknown) => {
        createdWebviews.delete(tab.id);
        setTabState(tab.id, null);
        throw error;
      });
    createdWebviews.set(tab.id, created);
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

export function getSidePanelTabUrl(tab: SidePanelTab | undefined) {
  return tab?.type === "browser" ? tab.url : undefined;
}

export function getSidePanelTabTitle(tab: SidePanelTab) {
  if (tab.type === "history") return "History";
  if (tab.title) return tab.title;
  if (tab.url === BLANK_PAGE_URL) return "New tab";
  try {
    return new URL(tab.url).hostname || tab.url;
  } catch {
    return tab.url;
  }
}
