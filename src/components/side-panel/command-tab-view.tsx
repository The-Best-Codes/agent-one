import { IconPlayerSkipForward, IconPlayerStopFilled, IconTerminal2 } from "@tabler/icons-react";
import type { Terminal } from "@termysh/web";
import type { ToolUIPart, UIMessage } from "ai";
import { useEffect, useRef } from "react";

import { CopyButton } from "@/components/common/copy-button";
import { Button } from "@/components/ui/button";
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

import { RunStatusBadge } from "./run-status";

const HIDE_CURSOR = "\x1b[?25l";
const SKIPPED_OUTPUT_TEXT = "\n[some output was skipped]\n";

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

function CommandTerminal({
  command,
  text,
  totalLength,
}: {
  command: string;
  text: string;
  totalLength: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const writtenLengthRef = useRef(0);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    if (!hostRef.current) return;
    const terminal = createTerminal(hostRef.current, { readOnly: true });
    terminal.write(`${HIDE_CURSOR}$ ${command}\n`);
    terminalRef.current = terminal;
    writtenLengthRef.current = 0;
    return () => terminal.dispose();
  }, [command]);

  useEffect(() => {
    terminalRef.current?.setOptions({ theme: getTerminalTheme(resolvedTheme) });
  }, [resolvedTheme]);

  useEffect(() => {
    const newLength = totalLength - writtenLengthRef.current;
    if (newLength <= 0) return;
    writtenLengthRef.current = totalLength;
    const isMissingOutput = newLength > text.length;
    terminalRef.current?.write(
      isMissingOutput ? `${SKIPPED_OUTPUT_TEXT}${text}` : text.slice(-newLength),
    );
  }, [text, totalLength]);

  return <div ref={hostRef} className="min-h-0 flex-1" />;
}

function CommandTabContent({ part }: { part: ToolUIPart }) {
  const { command, actionLabel, terminalOutput, controls, status, startedAt, endedAt, errorText } =
    useCommandRun(part);

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="command-tab">
      <div className="flex shrink-0 flex-col gap-2 border-b p-3">
        <div className="flex min-h-6 items-center gap-2">
          <IconTerminal2 className="size-4 shrink-0" />
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold" title={actionLabel}>
            {actionLabel ?? "Command"}
          </h2>
          <RunStatusBadge status={status} startedAt={startedAt} endedAt={endedAt} />
          {controls?.onMoveToBackground && (
            <Button
              variant="secondary"
              size="icon-xs"
              aria-label="Run command in background"
              title="Run in background (AgentOne continues without waiting)"
              onClick={controls.onMoveToBackground}
            >
              <IconPlayerSkipForward />
            </Button>
          )}
          {controls && (
            <Button variant="destructive" size="xs" onClick={controls.onStop}>
              <IconPlayerStopFilled data-icon="inline-start" />
              Stop
            </Button>
          )}
        </div>
        <div className="bg-muted/50 flex h-8 min-w-0 items-center gap-2 rounded-md border pr-1 pl-2.5 font-mono text-xs">
          <span className="text-muted-foreground select-none">$</span>
          <code className="min-w-0 flex-1 truncate" title={command}>
            {command}
          </code>
          <CopyButton
            text={command}
            size="icon-xs"
            className="size-6"
            variants={{ idle: "ghost", copying: "ghost", success: "ghost", error: "ghost" }}
            aria-label="Copy command"
            title="Copy command"
          />
        </div>
      </div>
      <CommandTerminal key={command} command={command} {...terminalOutput} />
      {errorText && (
        <div className="text-destructive max-h-32 shrink-0 overflow-y-auto border-t p-3 text-xs wrap-anywhere whitespace-pre-wrap">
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

  if (part) return <CommandTabContent part={part} />;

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
