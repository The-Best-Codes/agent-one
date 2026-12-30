import { stat } from "@tauri-apps/plugin-fs";
import { tool } from "ai";
import { z } from "zod";

import { raceWithAbort } from "@/lib/ai/tools/utils/abort";
import {
  type AdBlockInfo,
  BROWSER_GUIDANCE,
  type BrowserDownloadInfo,
  type BrowserTabInfo,
  getAdBlockInfo,
  getBrowserTabInfo,
  getNavigationMessage,
  getSidePanelInfo,
  listChatBrowserTabs,
  listChatDownloads,
  prepareBrowserTab,
  requireChatId,
  resolveAgentTab,
  resolveBrowserTab,
  runAndSettle,
  type SidePanelInfo,
} from "@/lib/ai/tools/utils/browser";
import {
  BLANK_PAGE_URL,
  type BrowserPageAction,
  browserTabHistory,
  evalInBrowserTab,
  navigateBrowserTab,
  isOpenableUrl,
  normalizeBrowserUrl,
  performBrowserPageAction,
  UNSUPPORTED_URL_MESSAGE,
} from "@/lib/browser";
import { normalizeLocalPath } from "@/lib/chat-mentions";
import {
  activateSidePanelTab,
  cancelDownload,
  closeSidePanelTab,
  hasBrowserWebview,
  moveSidePanelTab,
  openFileTab,
  openSidePanelTab,
  setAdBlockEnabled,
  setAdBlockForSite,
  setBrowserSiteMode,
  setBrowserTabUrl,
  setSidePanelOpen,
  waitForBrowserDownloads,
} from "@/lib/side-panel";

const MAX_SCRIPT_RESULT_LENGTH = 20_000;
const DOWNLOAD_WAIT_TIMEOUT_MS = 120_000;

const actionSchema = z.enum([
  "openTab",
  "openFile",
  "closeTab",
  "activateTab",
  "moveTab",
  "navigate",
  "back",
  "forward",
  "reload",
  "stop",
  "click",
  "hover",
  "type",
  "select",
  "check",
  "uncheck",
  "pressKey",
  "scroll",
  "runScript",
  "wait",
  "setAdBlocking",
  "setSiteMode",
  "cancelDownload",
  "openPanel",
  "closePanel",
]);

const inputSchema = z.object({
  summary: z
    .string()
    .describe(
      'A few words shown to the user describing this step, like "Open the pricing page" or "Fill in the email field".',
    ),
  action: actionSchema.describe(
    [
      "openTab: open url in a new tab and switch to it (unless background is true).",
      "openFile: show the file at path in a tab and switch to it (unless background is true). If it's already open, uses that tab.",
      "closeTab: close tabId.",
      "activateTab: switch the side panel to tabId.",
      "moveTab: move tabId to index (0 is the first tab).",
      "navigate: load url in the tab.",
      "back / forward / reload / stop: browser history controls. stop stops a page that's still loading.",
      "click: click ref. Use clickCount 2 for a double-click.",
      "hover: move the pointer over ref.",
      "type: replace the text in a textbox ref with text. Set submit to press Enter afterwards.",
      "select: choose the option whose label or value is text in a <select> ref.",
      "check / uncheck: set a checkbox, radio, or switch ref.",
      'pressKey: press key (like "Enter", "Escape", "ArrowDown", "a") on ref or the focused element.',
      "scroll: scroll the page, or ref, in direction by pages. With ref and no direction, scrolls ref into view.",
      "runScript: run JavaScript in the page as the body of an async function and get back what it returns (must be JSON-serializable). Use for anything the other actions can't do.",
      "wait: wait for the page to finish loading and for this chat's downloads to finish, or for milliseconds.",
      "setAdBlocking: turn the ad and tracker blocker on or off (enabled). With url, only for that site; without it, everywhere. Affected tabs reload.",
      'setSiteMode: choose which version of sites to load with siteMode: "mobile", "desktop", or "auto" (mobile when the side panel is narrow). This is the same setting the user has in the side panel menu, and open tabs reload.',
      "cancelDownload: cancel the download in progress from url.",
      "openPanel / closePanel: show or hide the side panel. Its tabs stay open while it's hidden.",
    ].join("\n"),
  ),
  tabId: z
    .string()
    .optional()
    .describe(
      "The tab to act on. Defaults to the browser tab the user is looking at, or looked at last. closeTab, activateTab, and moveTab also default to a file tab if the user is looking at one.",
    ),
  url: z
    .string()
    .optional()
    .describe(
      "For openTab and navigate. For setAdBlocking: the site to change, like a tab's URL. For cancelDownload: the download's URL.",
    ),
  path: z
    .string()
    .optional()
    .describe(
      "For openFile: the file's absolute path, plain and decoded, like `/Users/me/chart.png`.",
    ),
  background: z
    .boolean()
    .optional()
    .describe("For openTab and openFile: open the tab without switching to it."),
  index: z.number().int().min(0).optional().describe("For moveTab."),
  ref: z.number().int().min(1).optional().describe("Element ref from the latest snapshot."),
  text: z.string().optional().describe("For type and select."),
  submit: z.boolean().optional().describe("For type: press Enter after typing."),
  clickCount: z.number().int().min(1).max(2).optional().describe("For click."),
  key: z.string().optional().describe("For pressKey."),
  modifiers: z
    .array(z.enum(["ctrl", "meta", "alt", "shift"]))
    .optional()
    .describe("For pressKey: modifier keys to hold."),
  direction: z.enum(["up", "down", "left", "right"]).optional().describe("For scroll."),
  pages: z.number().min(0.1).max(20).optional().describe("For scroll. Defaults to 1."),
  script: z.string().optional().describe("For runScript."),
  timeoutSeconds: z
    .number()
    .min(1)
    .max(120)
    .optional()
    .describe("For runScript: how long to wait for the script. Defaults to 15."),
  enabled: z.boolean().optional().describe("For setAdBlocking."),
  siteMode: z.enum(["auto", "mobile", "desktop"]).optional().describe("For setSiteMode."),
  milliseconds: z
    .number()
    .int()
    .min(0)
    .max(30000)
    .optional()
    .describe("For wait: how long to wait. Without it, waits for the page to finish loading."),
});

type BrowserActInput = z.infer<typeof inputSchema>;

export interface BrowserActOutput {
  message: string;
  tab?: BrowserTabInfo;
  tabs?: BrowserTabInfo[];
  result?: string;
  adBlocking?: AdBlockInfo;
  panel?: SidePanelInfo;
  downloads?: BrowserDownloadInfo[];
}

function required<T>(value: T | undefined, name: string, action: string): T {
  if (value === undefined) throw new Error(`${action} needs ${name}.`);
  return value;
}

function toPageAction(input: BrowserActInput): BrowserPageAction | null {
  const { action } = input;
  switch (action) {
    case "click":
      return {
        type: "click",
        ref: required(input.ref, "ref", action),
        clickCount: input.clickCount,
      };
    case "hover":
      return { type: "hover", ref: required(input.ref, "ref", action) };
    case "type":
      return {
        type: "type",
        ref: required(input.ref, "ref", action),
        text: required(input.text, "text", action),
        submit: input.submit,
      };
    case "select":
      return {
        type: "select",
        ref: required(input.ref, "ref", action),
        text: required(input.text, "text", action),
      };
    case "check":
    case "uncheck":
      return { type: action, ref: required(input.ref, "ref", action) };
    case "pressKey":
      return {
        type: "pressKey",
        key: required(input.key ?? input.text, "key", action),
        ref: input.ref,
        modifiers: input.modifiers,
      };
    case "scroll":
      return { type: "scroll", ref: input.ref, direction: input.direction, pages: input.pages };
    default:
      return null;
  }
}

function stringifyResult(value: unknown) {
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  if (text === undefined) return "undefined";
  return text.length > MAX_SCRIPT_RESULT_LENGTH
    ? `${text.slice(0, MAX_SCRIPT_RESULT_LENGTH)}\n[Truncated ${text.length - MAX_SCRIPT_RESULT_LENGTH} characters]`
    : text;
}

function openableUrl(input: string) {
  const url = normalizeBrowserUrl(input);
  if (!isOpenableUrl(url)) throw new Error(UNSUPPORTED_URL_MESSAGE);
  return url;
}

async function openTab(chatId: string, url: string, background: boolean) {
  const tab = openSidePanelTab(chatId, openableUrl(url), {
    activate: !background,
    openedByAgent: true,
  });
  await prepareBrowserTab(tab);
  return tab;
}

async function act(
  chatId: string,
  input: BrowserActInput,
  abortSignal: AbortSignal | undefined,
): Promise<BrowserActOutput> {
  const { action } = input;

  if (action === "openTab") {
    const tab = await openTab(chatId, required(input.url, "url", action), !!input.background);
    return {
      message: "Opened a new tab.",
      tab: getBrowserTabInfo(chatId, tab.id),
      tabs: listChatBrowserTabs(chatId),
    };
  }

  if (action === "openFile") {
    const path = normalizeLocalPath(required(input.path, "path", action));
    if (!path) throw new Error("openFile needs an absolute path to a file on this computer.");
    try {
      await stat(path);
    } catch {
      throw new Error(`Couldn't find a file at ${path}.`);
    }
    abortSignal?.throwIfAborted();
    openFileTab(chatId, path, !input.background);
    const tabs = listChatBrowserTabs(chatId);
    return {
      message: "Opened the file.",
      tab: tabs.find((tab) => tab.filePath === path),
      tabs,
    };
  }

  if (action === "setAdBlocking") {
    const enabled = required(input.enabled, "enabled", action);
    if (input.url) await setAdBlockForSite(input.url, enabled);
    else await setAdBlockEnabled(enabled);
    const state = enabled ? "on" : "off";
    return {
      message: input.url
        ? `Turned ad blocking ${state} for this site.`
        : `Turned ad blocking ${state}.`,
      adBlocking: getAdBlockInfo(),
      tabs: listChatBrowserTabs(chatId),
    };
  }

  if (action === "setSiteMode") {
    setBrowserSiteMode(chatId, required(input.siteMode, "siteMode", action));
    return { message: "Changed the site version.", panel: getSidePanelInfo(chatId) };
  }

  if (action === "cancelDownload") {
    await cancelDownload(required(input.url, "url", action));
    return { message: "Canceled the download.", downloads: listChatDownloads(chatId) };
  }

  if (action === "openPanel" || action === "closePanel") {
    setSidePanelOpen(chatId, action === "openPanel");
    return {
      message: action === "openPanel" ? "Opened the side panel." : "Closed the side panel.",
      panel: getSidePanelInfo(chatId),
      tabs: listChatBrowserTabs(chatId),
    };
  }

  const isTabAction = action === "closeTab" || action === "activateTab" || action === "moveTab";
  const tab = isTabAction
    ? resolveAgentTab(chatId, input.tabId)
    : resolveBrowserTab(chatId, input.tabId);

  switch (action) {
    case "closeTab":
      closeSidePanelTab(chatId, tab.id);
      return { message: "Closed the tab.", tabs: listChatBrowserTabs(chatId) };
    case "activateTab":
      activateSidePanelTab(chatId, tab.id);
      setSidePanelOpen(chatId, true);
      return { message: "Switched to the tab.", tab: getBrowserTabInfo(chatId, tab.id) };
    case "moveTab":
      moveSidePanelTab(chatId, tab.id, required(input.index, "index", action));
      return { message: "Moved the tab.", tabs: listChatBrowserTabs(chatId) };
    case "navigate": {
      const url = openableUrl(required(input.url, "url", action));
      if (hasBrowserWebview(tab.id)) {
        await runAndSettle(tab.id, () => navigateBrowserTab(tab.id, url));
        if (url === BLANK_PAGE_URL) setBrowserTabUrl(tab.id, url);
      } else {
        setBrowserTabUrl(tab.id, url);
        await prepareBrowserTab({ ...tab, url });
      }
      const info = getBrowserTabInfo(chatId, tab.id);
      const stayed =
        url !== BLANK_PAGE_URL && info?.url === tab.url && new URL(url).href !== tab.url;
      return {
        message: getNavigationMessage(
          tab.id,
          stayed
            ? "The page didn't change. It may be busy, or asking the user to confirm leaving."
            : "Navigated.",
        ),
        tab: info,
      };
    }
    case "stop":
      if (hasBrowserWebview(tab.id)) await browserTabHistory(tab.id, "stop");
      return { message: "Stopped loading.", tab: getBrowserTabInfo(chatId, tab.id) };
    case "back":
    case "forward":
    case "reload":
      await prepareBrowserTab(tab);
      abortSignal?.throwIfAborted();
      await runAndSettle(tab.id, () => browserTabHistory(tab.id, action));
      return {
        message: getNavigationMessage(tab.id, "Done."),
        tab: getBrowserTabInfo(chatId, tab.id),
      };
    case "wait":
      await prepareBrowserTab(tab);
      if (input.milliseconds !== undefined) {
        await new Promise((resolve) => setTimeout(resolve, input.milliseconds));
      } else {
        await waitForBrowserDownloads(chatId, DOWNLOAD_WAIT_TIMEOUT_MS);
      }
      return {
        message: "Waited.",
        tab: getBrowserTabInfo(chatId, tab.id),
        downloads: listChatDownloads(chatId),
      };
    case "runScript": {
      await prepareBrowserTab(tab);
      abortSignal?.throwIfAborted();
      const script = required(input.script, "script", action);
      const value = await runAndSettle(tab.id, () =>
        evalInBrowserTab(tab.id, script, (input.timeoutSeconds ?? 15) * 1000),
      );
      return {
        message: "Ran the script.",
        tab: getBrowserTabInfo(chatId, tab.id),
        result: stringifyResult(value),
      };
    }
    default: {
      const pageAction = toPageAction(input);
      if (!pageAction) throw new Error(`Unknown action ${action}.`);
      if (tab.url === BLANK_PAGE_URL) {
        throw new Error("This tab is empty. Navigate it to a page first.");
      }
      await prepareBrowserTab(tab);
      abortSignal?.throwIfAborted();
      const result = await runAndSettle(tab.id, () => performBrowserPageAction(tab.id, pageAction));
      if (result.newTabUrl) {
        const opened = await openTab(chatId, result.newTabUrl, false);
        return {
          message: "The link opened in a new tab.",
          tab: getBrowserTabInfo(chatId, opened.id),
          tabs: listChatBrowserTabs(chatId),
        };
      }
      return {
        message: result.message ?? "Done.",
        tab: getBrowserTabInfo(chatId, tab.id),
      };
    }
  }
}

export const createBrowserActTool = (chatId: string | undefined) =>
  tool({
    description: `Control the browser in this chat's side panel: open, close, switch, and reorder tabs, show files, navigate, click, type, select, scroll, press keys, or run scripts on a page, show or hide the side panel, choose mobile or desktop sites, cancel downloads, and turn the ad blocker on or off.

${BROWSER_GUIDANCE}`,
    inputSchema,
    execute: async (input, { abortSignal }): Promise<BrowserActOutput> => {
      abortSignal?.throwIfAborted();
      const currentChatId = requireChatId(chatId);
      const startedAt = Date.now();
      const output = await raceWithAbort(act(currentChatId, input, abortSignal), abortSignal);
      const downloads = output.downloads ?? listChatDownloads(currentChatId, startedAt);
      return downloads.length > 0 ? { ...output, downloads } : output;
    },
  });
