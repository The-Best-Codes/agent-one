import { IconMessages } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";
import { useAtomValue } from "jotai";
import { Link, useParams } from "react-router";

import { usePersistence } from "@/contexts/persistence/persistence-hooks";
import { formatNumber } from "@/lib/intl";
import { chatIdsAtom } from "@/lib/jotai/atoms";

import { getToolInput } from "./tool-input";
import { ToolUI } from "./tool-ui";

interface ReadChatOutput {
  chatId?: string;
  title?: string;
  isCurrent?: boolean;
  start?: number;
  end?: number;
  transcriptChars?: number;
}

const ChatName = ({ chatId, savedTitle }: { chatId?: string; savedTitle?: string }) => {
  const { id: activeChatId } = useParams<{ id: string }>();
  const chatIds = useAtomValue(chatIdsAtom);
  const { loadChatMetadata } = usePersistence();

  if (!chatId) return savedTitle ?? "a past chat";
  if (chatId === activeChatId) return "this chat";
  if (!savedTitle && !chatIds.includes(chatId)) return `unknown chat "${chatId}"`;

  return (
    <Link
      to={`/chat/${chatId}`}
      className="inline-link"
      onClick={(event) => event.stopPropagation()}
    >
      {savedTitle || loadChatMetadata(chatId).title || "Untitled chat"}
    </Link>
  );
};

export const MessagePartToolReadChat = ({ part }: { part: ToolUIPart }) => {
  const { chatId } = getToolInput<{ chatId: string }>(part);
  const output = part.output as ReadChatOutput | undefined;
  const { start = 0, end = 0, transcriptChars: total = 0 } = output ?? {};
  const isWholeChat = start === 0 && end >= total;

  return (
    <ToolUI
      part={part}
      icon={IconMessages}
      ask={
        <>
          read <ChatName chatId={chatId} />
        </>
      }
      running={
        <>
          Reading <ChatName chatId={chatId} />
        </>
      }
      done={
        <>
          Read{" "}
          {output?.isCurrent ? (
            "this chat"
          ) : (
            <ChatName
              chatId={output?.chatId ?? chatId}
              savedTitle={output && (output.title || "Untitled chat")}
            />
          )}
          {!isWholeChat &&
            ` (characters ${formatNumber(start)}–${formatNumber(end)} of ${formatNumber(total)})`}
        </>
      }
    />
  );
};

MessagePartToolReadChat.displayName = "MessagePartToolReadChat";
