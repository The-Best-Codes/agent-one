import type { TextUIPart, UIMessage } from "ai";
import { useAtomValue } from "jotai";

import { MentionChip } from "@/components/chat/mention-chip";
import { MemoizedMarkdown } from "@/components/markdown/memoized-markdown";
import { PerformantMarkdown } from "@/components/markdown/performant-markdown";
import { useChatStatus } from "@/contexts/chat/chat-hooks";
import { splitChatMentions } from "@/lib/chat-mentions";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { cn } from "@/lib/utils";

export const MessagePartText = ({
  id,
  text,
  messageRole,
  isBusy,
}: {
  id: string;
  text: TextUIPart["text"];
  messageRole: UIMessage["role"];
  isBusy?: boolean;
}) => {
  const { status } = useChatStatus();
  const isStreaming = !!isBusy && (status === "streaming" || status === "submitted");
  const maxMessageLength = useAtomValue(settingAtoms.MAX_MESSAGE_LENGTH);
  const markdownRendering = useAtomValue(settingAtoms.MARKDOWN_RENDERING);
  const isTinted = useAtomValue(settingAtoms.TINT_MESSAGE_BUBBLES) && messageRole === "user";
  const shouldUsePerformantRenderer = text.length > maxMessageLength;

  if (!text || text.trim() === "") return null;

  const shouldRenderMarkdown = (() => {
    const renderingOption = markdownRendering;
    if (renderingOption === "both") return true;
    if (renderingOption === "neither") return false;
    if (renderingOption === "user") return messageRole === "user";
    if (renderingOption === "assistant") return messageRole === "assistant";
    return true;
  })();

  return (
    <div
      className={cn(
        "max-w-full rounded-md text-base",
        shouldRenderMarkdown && "prose prose-sm prose-quoteless prose-li:ps-0",
        shouldRenderMarkdown && (isTinted ? "prose-current" : "dark:prose-invert prose-neutral"),
        shouldUsePerformantRenderer && isTinted && "bg-background text-foreground p-2",
      )}
    >
      {shouldUsePerformantRenderer ? (
        <>
          <PerformantMarkdown content={text} />
        </>
      ) : shouldRenderMarkdown ? (
        <MemoizedMarkdown
          id={id}
          content={text}
          messageRole={messageRole}
          streaming={isStreaming}
        />
      ) : (
        <pre
          dir="auto"
          className="text-base wrap-break-word whitespace-pre-wrap"
          style={{
            fontFamily: "inherit",
          }}
        >
          {splitChatMentions(text).map((part, index) =>
            typeof part === "string" ? part : <MentionChip key={index} mention={part} />,
          )}
        </pre>
      )}
    </div>
  );
};
