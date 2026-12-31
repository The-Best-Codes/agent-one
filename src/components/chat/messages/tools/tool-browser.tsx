import {
  IconAppWindow,
  IconChevronDown,
  IconCircleCheck,
  IconCircleX,
  IconX,
} from "@tabler/icons-react";
import type { ToolUIPart } from "ai";
import { useState } from "react";

import { ChatLink } from "@/components/chat/chat-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/native/accordion";
import { Spinner } from "@/components/ui/spinner";
import { useChatApprovalHandler } from "@/contexts/chat/chat-hooks";
import type { BrowserActOutput } from "@/lib/ai/tools/browserAct";
import type { BrowserObserveOutput } from "@/lib/ai/tools/browserObserve";
import type { BrowserTabInfo } from "@/lib/ai/tools/utils/browser";
import { isWebUrl } from "@/lib/browser";
import { TOOL_CANCELLED_BY_USER_SYMBOL } from "@/lib/constants";
import { getFileName } from "@/lib/file-icons";
import { cn } from "@/lib/utils";

import { ToolErrorAccordion } from "./tool-error-accordion";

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

function describeObserve(input: BrowserToolInput, output?: BrowserObserveOutput) {
  if (input.action === "listTabs") return "Looked at the browser tabs";
  if (input.action === "screenshot") {
    return output ? `Took a screenshot of ${tabName(output.tab)}` : "Taking a screenshot";
  }
  if (!output) return input.action === "readText" ? "Reading the page" : "Looking at the page";
  return `${input.action === "readText" ? "Read" : "Looked at"} ${tabName(output.tab)}`;
}

function describeAct(input: BrowserToolInput) {
  if (input.summary?.trim()) return input.summary.trim();
  switch (input.action) {
    case "openTab":
      return input.url ? `Open ${input.url}` : "Open a tab";
    case "openFile":
      return input.path ? `Open ${getFileName(input.path)}` : "Open a file";
    case "navigate":
      return input.url ? `Go to ${input.url}` : "Navigate";
    case "runScript":
      return "Run a script on the page";
    case "setAdBlocking":
      return `Turn ad blocking ${input.enabled === false ? "off" : "on"}${input.url ? ` for ${input.url}` : ""}`;
    default:
      return "Use the browser";
  }
}

const DOWNLOAD_STATUS_LABELS = {
  downloading: "Downloading",
  finished: "Downloaded",
  failed: "Failed",
  canceled: "Canceled",
} as const;

function CodeBlock({ children }: { children: string }) {
  return (
    <pre className="bg-muted max-h-64 overflow-auto rounded-md p-2 font-mono text-xs whitespace-pre-wrap">
      {children}
    </pre>
  );
}

function Details({ input, output }: { input: BrowserToolInput; output?: unknown }) {
  const act = output as BrowserActOutput | undefined;
  const observe = output as BrowserObserveOutput | undefined;
  const typed = input.action === "type" ? input.text : undefined;
  const pageUrl = act?.tab?.url ?? observe?.tab?.url ?? input.url;
  const downloads = act?.downloads ?? observe?.downloads;

  return (
    <div className="flex flex-col gap-2">
      {act?.message ? <p>{act.message}</p> : null}
      {input.path ? <CodeBlock>{input.path}</CodeBlock> : null}
      {typed ? <CodeBlock>{typed}</CodeBlock> : null}
      {input.script ? <CodeBlock>{input.script}</CodeBlock> : null}
      {act?.result ? <CodeBlock>{act.result}</CodeBlock> : null}
      {observe?.content ? <CodeBlock>{observe.content}</CodeBlock> : null}
      {observe?.screenshotPath ? <CodeBlock>{observe.screenshotPath}</CodeBlock> : null}
      {downloads?.length ? (
        <ul className="flex flex-col gap-1">
          {downloads.map((download) => (
            <li
              key={`${download.url}-${download.path}`}
              className="flex min-w-0 items-center gap-2"
            >
              <span className="truncate">{download.path ?? download.url}</span>
              <Badge variant="secondary">{DOWNLOAD_STATUS_LABELS[download.status]}</Badge>
            </li>
          ))}
        </ul>
      ) : null}
      {input.action === "listTabs" && observe?.tabs ? (
        observe.tabs.length === 0 ? (
          <p className="text-muted-foreground">No tabs are open.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {observe.tabs.map((tab) => (
              <li key={tab.tabId} className="flex min-w-0 items-center gap-2">
                <span className="truncate">{tabName(tab)}</span>
                {tab.active ? <Badge variant="secondary">Active</Badge> : null}
              </li>
            ))}
          </ul>
        )
      ) : null}
      {pageUrl && isWebUrl(pageUrl) ? (
        <ChatLink
          href={pageUrl}
          className="text-muted-foreground hover:text-link w-fit max-w-full truncate text-xs hover:underline"
        >
          {pageUrl}
        </ChatLink>
      ) : null}
    </div>
  );
}

function BrowserToolPart({ part, kind }: { part: ToolUIPart; kind: "observe" | "act" }) {
  const callId = part.toolCallId;
  const input = (part.input ?? {}) as BrowserToolInput;
  const approvalHandler = useChatApprovalHandler();
  const [isMainOpen, setIsMainOpen] = useState<boolean | undefined>();
  const [isErrorOpen, setIsErrorOpen] = useState<boolean | undefined>();

  const summary =
    kind === "observe"
      ? describeObserve(
          input,
          part.state === "output-available" ? (part.output as BrowserObserveOutput) : undefined,
        )
      : describeAct(input);

  const denied = (
    <div key={callId} className="text-muted-foreground flex items-center gap-1 text-sm font-bold">
      <IconCircleX className="size-4 shrink-0" />
      Browser action denied
    </div>
  );

  switch (part.state) {
    case "approval-requested":
      return (
        <div
          key={callId}
          className="border-border flex w-full max-w-2xl flex-col gap-2 rounded-md border p-2"
        >
          <div className="flex items-center gap-1 text-sm font-bold">
            <IconAppWindow className="text-foreground size-4 shrink-0" />
            <span className="truncate">
              {kind === "observe"
                ? "AgentOne wants to read a browser tab"
                : `AgentOne wants to: ${summary}`}
            </span>
          </div>
          <div className="text-sm">
            <Details input={input} />
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => approvalHandler?.({ id: part.approval.id, approved: false })}
            >
              <IconX data-icon="inline-start" />
              Deny
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => approvalHandler?.({ id: part.approval.id, approved: true })}
            >
              <IconCircleCheck data-icon="inline-start" />
              Approve
            </Button>
          </div>
        </div>
      );
    case "output-denied":
      return denied;
    case "input-streaming":
    case "approval-responded":
    case "input-available":
      if (part.approval?.approved === false) return denied;
      return (
        <div key={callId} className="flex items-center gap-1 text-sm font-bold">
          <Spinner />
          <span className="truncate">{summary}</span>
        </div>
      );
    case "output-available":
      return (
        <Accordion
          key={callId}
          type="single"
          collapsible
          value={isMainOpen ? callId : ""}
          onValueChange={(value) => setIsMainOpen(value === callId)}
          className="flex flex-row bg-transparent p-0 text-sm"
        >
          <AccordionItem
            value={callId}
            className={cn(
              "group/browser-tool border-border w-fit max-w-full rounded-md border-0 transition-[padding] duration-200",
              isMainOpen && "border border-b! w-full max-w-2xl p-2",
            )}
          >
            <AccordionTrigger
              icon={
                <div className="relative">
                  <IconAppWindow
                    className={cn(
                      "text-foreground absolute inset-0 size-4 shrink-0 transition-[opacity,scale] duration-200 group-hover/browser-tool:scale-0 group-hover/browser-tool:opacity-0",
                      isMainOpen && "scale-0 opacity-0",
                    )}
                  />
                  <IconChevronDown
                    className={cn(
                      "text-foreground size-4 shrink-0 scale-0 opacity-0 transition-[opacity,scale] duration-200 group-hover/browser-tool:scale-100 group-hover/browser-tool:opacity-100",
                      isMainOpen && "scale-100 opacity-100",
                    )}
                  />
                </div>
              }
              iconPosition="left"
              shouldRotateIcon={true}
              className="justify-start gap-1 p-0 font-bold hover:no-underline"
            >
              <span className="max-w-2xl truncate">{summary}</span>
            </AccordionTrigger>
            <AccordionContent className="p-0 pt-2">
              <Details input={input} output={part.output} />
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      );
    case "output-error":
      if (part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL)
        return (
          <div
            key={callId}
            className="text-muted-foreground flex items-center gap-1 text-sm font-bold"
          >
            <IconCircleX className="size-4 shrink-0" />
            Cancelled
          </div>
        );
      return (
        <ToolErrorAccordion
          callId={callId}
          errorText={part.errorText}
          isOpen={isErrorOpen}
          onOpenChange={setIsErrorOpen}
          title={`Couldn't ${summary.charAt(0).toLowerCase()}${summary.slice(1)}`}
        />
      );
    default:
      return (
        <div key={callId} className="flex items-center gap-1 text-sm font-bold">
          <IconAppWindow className="size-4 shrink-0" />
          Browser tool accessed
        </div>
      );
  }
}

export const MessagePartToolBrowserObserve = ({ part }: { part: ToolUIPart }) => (
  <BrowserToolPart part={part} kind="observe" />
);

export const MessagePartToolBrowserAct = ({ part }: { part: ToolUIPart }) => (
  <BrowserToolPart part={part} kind="act" />
);
