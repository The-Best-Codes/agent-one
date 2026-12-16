import { tool } from "ai";
import { z } from "zod";

import { raceWithAbort } from "@/lib/ai/tools/utils/abort";
import {
  type AdBlockInfo,
  BROWSER_GUIDANCE,
  getAdBlockInfo,
  type BrowserTabInfo,
  getBrowserTabInfo,
  listChatBrowserTabs,
  prepareBrowserTab,
  requireChatId,
  resolveBrowserTab,
} from "@/lib/ai/tools/utils/browser";
import { BLANK_PAGE_URL, readBrowserTabText, snapshotBrowserTab } from "@/lib/browser";
import type { BrowserObserveToolConfig } from "@/lib/settings/types";

export interface BrowserObserveOutput {
  tabs: BrowserTabInfo[];
  adBlocking?: AdBlockInfo;
  tab?: BrowserTabInfo;
  content?: string;
  truncated?: boolean;
  nextOffset?: number | null;
}

export const createBrowserObserveTool = (
  config: BrowserObserveToolConfig,
  chatId: string | undefined,
) =>
  tool({
    description: `See the browser tabs in this chat's side panel and read what's on them.

- listTabs: list the open tabs and the ad blocker's settings.
- snapshot: an outline of the page's text and interactive elements. Each interactive element has a [ref=N] you can pass to browserAct.
- readText: the page's plain text, for reading long articles. Use offset to continue where nextOffset says.

${BROWSER_GUIDANCE}`,
    inputSchema: z.object({
      action: z.enum(["listTabs", "snapshot", "readText"]),
      tabId: z
        .string()
        .optional()
        .describe("The tab to read. Defaults to the tab the user is looking at."),
      maxLength: z
        .number()
        .int()
        .min(500)
        .max(50000)
        .optional()
        .describe(`Maximum characters to return. Defaults to ${config.defaultMaxLength}.`),
      offset: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("For readText: the character to start from."),
    }),
    execute: async (input, { abortSignal }): Promise<BrowserObserveOutput> => {
      abortSignal?.throwIfAborted();
      const currentChatId = requireChatId(chatId);

      if (input.action === "listTabs") {
        return { tabs: listChatBrowserTabs(currentChatId), adBlocking: getAdBlockInfo() };
      }

      const tab = resolveBrowserTab(currentChatId, input.tabId);
      if (tab.url === BLANK_PAGE_URL) {
        throw new Error("This tab is empty. Navigate it to a page with browserAct first.");
      }
      await raceWithAbort(prepareBrowserTab(tab), abortSignal);

      const maxLength = input.maxLength ?? config.defaultMaxLength;
      const page = await raceWithAbort(
        input.action === "snapshot"
          ? snapshotBrowserTab(tab.id, maxLength)
          : readBrowserTabText(tab.id, input.offset ?? 0, maxLength),
        abortSignal,
      );

      return {
        tabs: listChatBrowserTabs(currentChatId),
        tab: getBrowserTabInfo(currentChatId, tab.id),
        content: page.content,
        truncated: page.truncated,
        nextOffset: page.nextOffset,
      };
    },
  });
