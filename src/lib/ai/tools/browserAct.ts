import { tool } from "ai";
import { z } from "zod";

import { raceWithAbort } from "@/lib/ai/tools/utils/abort";
import {
  type AdBlockInfo,
  BROWSER_GUIDANCE,
  type BrowserTabInfo,
  getAdBlockInfo,
  getBrowserTabInfo,
  listChatBrowserTabs,
  prepareBrowserTab,
  requireChatId,
  resolveBrowserTab,
  runAndSettle,
} from "@/lib/ai/tools/utils/browser";
import {
  BLANK_PAGE_URL,
  type BrowserPageAction,
  browserTabHistory,
  evalInBrowserTab,
  navigateBrowserTab,
  normalizeBrowserUrl,
  performBrowserPageAction,
} from "@/lib/browser";
import {
  activateSidePanelTab,
  closeSidePanelTab,
  hasBrowserWebview,
  moveSidePanelTab,
  openSidePanelTab,
  setAdBlockEnabled,
  setAdBlockForSite,
  setBrowserTabUrl,
  setSidePanelOpen,
} from "@/lib/side-panel";

const MAX_SCRIPT_RESULT_LENGTH = 20_000;

const actionSchema = z.enum([
  "openTab",
  "closeTab",
  "activateTab",
  "moveTab",
  "navigate",
  "back",
  "forward",
  "reload",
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
      "closeTab: close tabId.",
      "activateTab: switch the side panel to tabId.",
      "moveTab: move tabId to index (0 is the first tab).",
      "navigate: load url in the tab.",
      "back / forward / reload: browser history controls.",
      "click: click ref. Use clickCount 2 for a double-click.",
      "hover: move the pointer over ref.",
      "type: replace the text in a textbox ref with text. Set submit to press Enter afterwards.",
      "select: choose the option whose label or value is text in a <select> ref.",
      "check / uncheck: set a checkbox, radio, or switch ref.",
      'pressKey: press key (like "Enter", "Escape", "ArrowDown", "a") on ref or the focused element.',
      "scroll: scroll the page, or ref, in direction by pages. With ref and no direction, scrolls ref into view.",
      "runScript: run JavaScript in the page as the body of an async function and get back what it returns (must be JSON-serializable). Use for anything the other actions can't do.",
      "wait: wait for the page to finish loading, or for milliseconds.",
      "setAdBlocking: turn the ad and tracker blocker on or off (enabled). With url, only for that site; without it, everywhere. Affected tabs reload.",
    ].join("\n"),
  ),
  tabId: z
    .string()
    .optional()
    .describe("The tab to act on. Defaults to the tab the user is looking at."),
  url: z
    .string()
    .optional()
    .describe("For openTab and navigate. For setAdBlocking: the site to change, like a tab's URL."),
  background: z.boolean().optional().describe("For openTab: open the tab without switching to it."),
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

async function openTab(chatId: string, url: string, background: boolean) {
  const tab = openSidePanelTab(chatId, url, { activate: !background });
  await prepareBrowserTab(tab);
  return tab;
}

async function act(chatId: string, input: BrowserActInput): Promise<BrowserActOutput> {
  const { action } = input;

  if (action === "openTab") {
    const tab = await openTab(chatId, required(input.url, "url", action), !!input.background);
    return {
      message: "Opened a new tab.",
      tab: getBrowserTabInfo(chatId, tab.id),
      tabs: listChatBrowserTabs(chatId),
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

  const tab = resolveBrowserTab(chatId, input.tabId);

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
      const url = normalizeBrowserUrl(required(input.url, "url", action));
      setBrowserTabUrl(tab.id, url);
      if (hasBrowserWebview(tab.id)) {
        await runAndSettle(tab.id, () => navigateBrowserTab(tab.id, url));
      } else {
        await prepareBrowserTab({ ...tab, url });
      }
      return { message: "Navigated.", tab: getBrowserTabInfo(chatId, tab.id) };
    }
    case "back":
    case "forward":
    case "reload":
      await prepareBrowserTab(tab);
      await runAndSettle(tab.id, () => browserTabHistory(tab.id, action));
      return { message: "Done.", tab: getBrowserTabInfo(chatId, tab.id) };
    case "wait":
      await prepareBrowserTab(tab);
      if (input.milliseconds !== undefined) {
        await new Promise((resolve) => setTimeout(resolve, input.milliseconds));
      }
      return { message: "Waited.", tab: getBrowserTabInfo(chatId, tab.id) };
    case "runScript": {
      await prepareBrowserTab(tab);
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
    description: `Control the browser tabs in this chat's side panel: open, close, switch, and reorder tabs, navigate, click, type, select, scroll, press keys, or run scripts on a page, and turn the ad blocker on or off.

${BROWSER_GUIDANCE}`,
    inputSchema,
    execute: async (input, { abortSignal }): Promise<BrowserActOutput> => {
      abortSignal?.throwIfAborted();
      return raceWithAbort(act(requireChatId(chatId), input), abortSignal);
    },
  });
