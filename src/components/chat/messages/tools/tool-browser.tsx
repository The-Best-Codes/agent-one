import { IconAppWindow } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { ChatLink } from "@/components/chat/chat-link";
import { Badge } from "@/components/ui/badge";
import { useSidePanelChatId } from "@/contexts/side-panel/side-panel-hooks";
import { useChatSidePanel } from "@/hooks/use-chat-side-panel";
import type { BrowserActOutput } from "@/lib/ai/tools/browserAct";
import type { BrowserObserveOutput } from "@/lib/ai/tools/browserObserve";
import type { BrowserTabInfo } from "@/lib/ai/tools/utils/browser";
import { isWebUrl } from "@/lib/browser";
import { getFileName } from "@/lib/file-icons";
import { lowercaseFirst } from "@/lib/intl";
import { getDefaultBrowserTabId, getSidePanelTabTitle } from "@/lib/side-panel";

import { getToolInput } from "./tool-input";
import { ToolBlock, ToolList, ToolListItem, ToolMeta, ToolUI } from "./tool-ui";

interface BrowserToolInput {
  summary?: string;
  action?: string;
  url?: string;
  path?: string;
  text?: string;
  script?: string;
  key?: string;
  ref?: number;
  enabled?: boolean;
  tabId?: string;
  submit?: boolean;
  clickCount?: number;
  modifiers?: string[];
  direction?: string;
  siteMode?: "auto" | "mobile" | "desktop";
}

function tabName(tab: BrowserTabInfo | undefined) {
  if (!tab) return "the page";
  if (tab.title) return tab.title;
  try {
    return new URL(tab.url ?? "").hostname;
  } catch {
    return "the page";
  }
}

function describeObserve(input: BrowserToolInput, page: string) {
  switch (input.action) {
    case "listTabs":
      return {
        plain: "look at the browser tabs",
        running: "Looking at the browser tabs",
        done: "Looked at the browser tabs",
      };
    case "screenshot":
      return {
        plain: `take a screenshot of ${page}`,
        running: `Taking a screenshot of ${page}`,
        done: `Took a screenshot of ${page}`,
      };
    case "readText":
      return { plain: `read ${page}`, running: `Reading ${page}`, done: `Read ${page}` };
    default:
      return { plain: `look at ${page}`, running: `Looking at ${page}`, done: `Looked at ${page}` };
  }
}

function describeAction(input: BrowserToolInput) {
  const element = input.ref === undefined ? "the page" : `element ${input.ref}`;
  switch (input.action) {
    case "openTab":
      return input.url ? `Open ${input.url}` : "Open a tab";
    case "openFile":
      return input.path ? `Open ${getFileName(input.path)}` : "Open a file";
    case "closeTab":
      return "Close the tab";
    case "activateTab":
      return "Switch to the tab";
    case "moveTab":
      return "Move the tab";
    case "navigate":
      return input.url ? `Go to ${input.url}` : "Navigate";
    case "back":
      return "Go back";
    case "forward":
      return "Go forward";
    case "reload":
      return "Reload the page";
    case "stop":
      return "Stop loading the page";
    case "click":
      return `${input.clickCount === 2 ? "Double-click" : "Click"} ${element}`;
    case "hover":
      return `Point at ${element}`;
    case "type":
      return `Type into ${element}${input.submit ? " and press Enter" : ""}`;
    case "select":
      return `Choose "${input.text ?? ""}" in ${element}`;
    case "check":
      return `Check ${element}`;
    case "uncheck":
      return `Uncheck ${element}`;
    case "pressKey":
      return `Press ${[...(input.modifiers ?? []), input.key ?? input.text ?? "a key"].join("+")}`;
    case "scroll":
      return input.direction ? `Scroll ${element} ${input.direction}` : `Scroll to ${element}`;
    case "runScript":
      return "Run a script on the page";
    case "wait":
      return "Wait";
    case "setAdBlocking":
      return `Turn ad blocking ${input.enabled === false ? "off" : "on"}${input.url ? ` for ${input.url}` : " for all sites"}`;
    case "setSiteMode":
      return input.siteMode === "auto"
        ? "Choose mobile or desktop sites automatically"
        : `Load the ${input.siteMode ?? "other"} version of sites`;
    case "cancelDownload":
      return input.url ? `Cancel the download from ${input.url}` : "Cancel a download";
    case "openPanel":
      return "Show the side panel";
    case "closePanel":
      return "Hide the side panel";
    default:
      return "Use the browser";
  }
}

const ACTIONS_WITHOUT_TAB = new Set([
  "listTabs",
  "openTab",
  "openFile",
  "setAdBlocking",
  "setSiteMode",
  "cancelDownload",
  "openPanel",
  "closePanel",
]);

const ACTIONS_WITH_FILE_TABS = new Set(["closeTab", "activateTab", "moveTab"]);

function useTargetTab(input: BrowserToolInput, isEnabled: boolean) {
  const chatId = useSidePanelChatId();
  const panel = useChatSidePanel((isEnabled && chatId) || "");
  if (!isEnabled || !chatId || !input.action || ACTIONS_WITHOUT_TAB.has(input.action)) return;
  const activeFileTab =
    panel.open && ACTIONS_WITH_FILE_TABS.has(input.action)
      ? panel.tabs.find((tab) => tab.id === panel.activeTabId && tab.filePath)
      : undefined;
  const tabId = input.tabId ?? activeFileTab?.id ?? getDefaultBrowserTabId(chatId);
  return panel.tabs.find((tab) => tab.id === tabId);
}

const DOWNLOAD_STATUS_LABELS = {
  downloading: "Downloading",
  finished: "Downloaded",
  failed: "Failed",
  canceled: "Canceled",
} as const;

export const MessagePartToolBrowser = ({ part }: { part: ToolUIPart }) => {
  const input = getToolInput<BrowserToolInput>(part);
  const output = (part.state === "output-available" ? part.output : undefined) as
    | Partial<BrowserActOutput & BrowserObserveOutput>
    | undefined;
  const targetTab = useTargetTab(input, part.state === "approval-requested");

  const isObserve = part.type === "tool-browserObserve";
  const action = describeAction(input);
  const summary = input.summary?.trim() || action;
  const labels = isObserve
    ? describeObserve(
        input,
        !output?.tab && targetTab ? getSidePanelTabTitle(targetTab) : tabName(output?.tab),
      )
    : { plain: lowercaseFirst(summary), running: summary, done: summary };

  const typedText = input.action === "type" ? input.text : undefined;
  const url = output?.tab?.url ?? input.url ?? targetTab?.url;
  const isUrlVisible = url && isWebUrl(url) && !summary.includes(url) && !action.includes(url);
  const exactAction = !isObserve && summary !== action && action;
  const openTabs = input.action === "listTabs" ? output?.tabs : undefined;

  return (
    <ToolUI
      part={part}
      icon={IconAppWindow}
      ask={labels.plain}
      running={labels.running}
      done={`${labels.done}${output?.tab?.loadError ? " (page didn't load)" : ""}`}
      details={
        (exactAction || isUrlVisible || input.path || typedText || input.script) && (
          <>
            <ToolMeta
              items={[
                exactAction,
                isUrlVisible && (
                  <ChatLink href={url} className="inline-link break-all">
                    {url}
                  </ChatLink>
                ),
              ]}
            />
            {input.path && <ToolBlock isCode>{input.path}</ToolBlock>}
            {typedText && <ToolBlock>{typedText}</ToolBlock>}
            {input.script && <ToolBlock isCode>{input.script}</ToolBlock>}
          </>
        )
      }
      result={
        output && (
          <>
            <ToolMeta
              items={[
                output.message,
                output.tab?.loadError,
                output.truncated && "Only part of the page was read",
                openTabs?.length === 0 && "No tabs are open",
              ]}
            />
            {output.result && <ToolBlock isCode>{output.result}</ToolBlock>}
            {output.content && <ToolBlock>{output.content}</ToolBlock>}
            {output.screenshotPath && <ToolBlock isCode>{output.screenshotPath}</ToolBlock>}
            {openTabs && openTabs.length > 0 && (
              <ToolList>
                {openTabs.map((tab) => (
                  <ToolListItem
                    key={tab.tabId}
                    title={tabName(tab)}
                    badge={tab.active && <Badge variant="secondary">Active</Badge>}
                    description={tab.url}
                  />
                ))}
              </ToolList>
            )}
            {output.downloads && output.downloads.length > 0 && (
              <ToolList>
                {output.downloads.map((download) => (
                  <ToolListItem
                    key={`${download.url}-${download.path}`}
                    title={download.path ?? download.url}
                    badge={
                      <Badge variant="secondary">{DOWNLOAD_STATUS_LABELS[download.status]}</Badge>
                    }
                  />
                ))}
              </ToolList>
            )}
          </>
        )
      }
    />
  );
};

MessagePartToolBrowser.displayName = "MessagePartToolBrowser";
