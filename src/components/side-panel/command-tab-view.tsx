import { IconTerminal2 } from "@tabler/icons-react";
import type { Terminal } from "@termysh/web";
import type { ToolUIPart, UIMessage } from "ai";
import { useEffect, useRef } from "react";

import { CommandControls } from "@/components/chat/messages/parts/command-controls";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { useChatLoading, useChatMessages } from "@/contexts/chat/chat-hooks";
import { useCommandRun } from "@/hooks/use-command-run";
import { getSubagentMessage } from "@/hooks/use-subagent-run";
import { useTheme } from "@/hooks/use-theme";
import { getSubAgentLiveState } from "@/lib/ai/tools/subAgent";
import { createTerminal, getTerminalTheme } from "@/lib/terminal";

const HIDE_CURSOR = "\x1b[?25l";

function findCommandPart(messages: UIMessage[], callId: string): ToolUIPart | undefined {
  return messages
    .flatMap((message) => message.parts)
    .flatMap((part) => {
      if (part.type === "tool-executeCommand") {
        const commandPart = part as ToolUIPart;
        return commandPart.toolCallId === callId ? [commandPart] : [];
      }
      if (part.type === "tool-subAgent") {
        const subagentPart = part as ToolUIPart;
        const message = getSubagentMessage(
          subagentPart,
          getSubAgentLiveState(subagentPart.toolCallId),
        );
        return (message && findCommandPart([message], callId)) ?? [];
      }
      return [];
    })
    .at(-1);
}

function CommandTerminal({ text }: { text: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const writtenTextRef = useRef("");
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    if (!hostRef.current) return;
    const terminal = createTerminal(hostRef.current, { readOnly: true });
    terminalRef.current = terminal;
    writtenTextRef.current = "";
    return () => terminal.dispose();
  }, []);

  useEffect(() => {
    terminalRef.current?.setOptions({ theme: getTerminalTheme(resolvedTheme) });
  }, [resolvedTheme]);

  useEffect(() => {
    const terminal = terminalRef.current;
    if (!terminal) return;
    const writtenText = writtenTextRef.current;
    writtenTextRef.current = text;
    if (writtenText && text.startsWith(writtenText)) {
      terminal.write(text.slice(writtenText.length));
      return;
    }
    const line = terminal.viewportY;
    const isAtBottom = line >= terminal.historySize;
    terminal.reset();
    terminal.write(HIDE_CURSOR + text, () => {
      if (!isAtBottom) terminal.scrollToLine(line);
    });
  }, [text]);

  return <div ref={hostRef} className="min-h-0 flex-1" />;
}

function CommandTabContent({ part }: { part: ToolUIPart }) {
  const { command, actionLabel, output, liveState, isRunning, statusText, errorText } =
    useCommandRun(part);

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="command-tab">
      <div className="border-border flex min-h-9.25 shrink-0 items-center gap-1 border-b px-3 py-1.5 text-sm">
        {isRunning ? <Spinner /> : <IconTerminal2 className="size-4 shrink-0" />}
        {actionLabel && (
          <span className="min-w-0 truncate font-bold" title={actionLabel}>
            {actionLabel}
          </span>
        )}
        <span className="text-muted-foreground shrink-0">{statusText}</span>
        <div className="ml-auto">
          <CommandControls liveState={liveState} />
        </div>
      </div>
      <CommandTerminal text={`$ ${command}\n${output.stdout}${output.stderr}`} />
      {errorText && (
        <div className="text-destructive max-h-32 shrink-0 overflow-y-auto p-3 text-xs wrap-anywhere whitespace-pre-wrap">
          {errorText}
        </div>
      )}
    </div>
  );
}

export function CommandTabView({ callId }: { callId: string }) {
  const messages = useChatMessages();
  const isChatLoading = useChatLoading();
  const part = findCommandPart(messages, callId);

  if (part) return <CommandTabContent part={{ ...part }} />;

  if (isChatLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner size="2xl" />
      </div>
    );
  }

  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <IconTerminal2 />
        </EmptyMedia>
        <EmptyTitle>Command not found</EmptyTitle>
        <EmptyDescription>
          The message that ran this command is no longer in this chat.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
