import type { TextUIPart, ToolUIPart, UIMessage } from "ai";
import { useSetAtom } from "jotai";
import { memo, useCallback, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";

// When these imports are updates, check if ./src/components/a1/messages/parts/subagent-transcript.tsx needs to be updated as well!
import { MessageLoadingIndicator } from "@/components/chat/message-loading-indicator";
import { useChatStatus, useGetChatMessages } from "@/contexts/chat/chat-hooks";
import { usePersistence } from "@/contexts/persistence/persistence-hooks";
import { isCompactionPart } from "@/lib/ai/compaction";
import { getToolDisplayName } from "@/lib/ai/tools/mcp";
import { setMessageEditingAtom } from "@/lib/jotai/message-editing-atoms";
import { getLogger } from "@/lib/logger";

import { MessageGroup } from "./group";
import { MessagePartCompaction } from "./parts/compaction";
import { MessagePartDynamicTool } from "./parts/dynamic-tool";
import { MessagePartFallback } from "./parts/fallback";
import { MessagePartFile } from "./parts/file";
import { MessagePartReasoning } from "./parts/reasoning";
import { MessagePartSteering } from "./parts/steering";
import { MessagePartStepStart } from "./parts/step-start";
import { MessagePartText } from "./parts/text";
import { MessagePartList } from "./step-group";
import { getPartKey } from "./steps";
import { MessageToolHandler } from "./tool-handler";
import { UserMessageEditor } from "./user-message-editor";

const logger = getLogger(import.meta.url);

const MessagePartsInternal = ({
  message,
  isLastMessage,
}: {
  message: UIMessage;
  isLastMessage?: boolean;
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const setMessageEditing = useSetAtom(setMessageEditingAtom);

  const navigate = useNavigate();
  const { id: activeChatId } = useParams<{ id: string }>();
  const { branchChat } = usePersistence();
  const getMessages = useGetChatMessages();
  const { status } = useChatStatus();
  const isStreaming = isLastMessage && status === "streaming";

  const handleEdit = useCallback(() => {
    setMessageEditing({ isEditing: true, messageId: message.id });
    setIsEditing(true);
  }, [message.id, setMessageEditing]);

  const handleCloseEditor = useCallback(() => {
    setMessageEditing({ isEditing: false, messageId: message.id });
    setIsEditing(false);
  }, [message.id, setMessageEditing]);

  const handleBranch = useCallback(() => {
    if (!activeChatId) {
      logger.error("Cannot branch a new, unsaved chat.");
      return;
    }
    try {
      const newChatId = branchChat({
        originalChatId: activeChatId,
        branchFromMessageId: message.id,
        messages: getMessages(),
      });
      void navigate(`/chat/${newChatId}`);
    } catch (error) {
      logger.error("Failed to branch chat:", error);
    }
  }, [activeChatId, message.id, navigate, branchChat, getMessages]);

  const getCopyContent = useCallback(() => {
    return message.parts
      .map((part) => {
        if (part.type === "text") {
          return (part as TextUIPart).text;
        } else if (part.type === "file") {
          return `[File: ${part.filename || "Unnamed file"}]`;
        } else if (part.type === "reasoning") {
          return `[Reasoning: ${part.text}]`;
        } else if (part.type === "source-url") {
          return `[Source URL: ${part?.title || "Untitled URL"}, ${part?.url || "Unknown URL"}]`;
        } else if (part.type === "source-document") {
          return `[Source Document: ${part?.title || "Unnamed document"}, ${
            part?.filename || "Unnamed file"
          }]`;
        } else if (isCompactionPart(part)) {
          return null;
        } else if (part.type.startsWith("data-")) {
          return `[Data: ${JSON.stringify(part)}]`;
        } else if (part.type === "tool-describeNextTool") {
          return null;
        } else if (part.type.startsWith("tool-")) {
          const toolPart = part as ToolUIPart;
          return `[Tool: ${getToolDisplayName(toolPart.type.replace("tool-", ""), toolPart.title)}]`;
        } else if (part.type === "dynamic-tool") {
          return `[Dynamic Tool: ${getToolDisplayName(part.toolName, part.title)}]`;
        } else if (part.type === "step-start") {
          return null;
        }
        return "";
      })
      .filter(Boolean)
      .join("\n");
  }, [message.parts]);

  const getTextToSpeechContent = useCallback(() => {
    return message.parts
      .map((part) => {
        if (part.type === "text") {
          return (part as TextUIPart).text;
        }

        return null;
      })
      .filter(Boolean)
      .join("\n");
  }, [message.parts]);

  const renderedParts = useMemo(() => {
    const renderPart = (part: UIMessage["parts"][number], i: number) => {
      const key = getPartKey(message, i);

      switch (part.type) {
        case "text":
          return (
            <MessagePartText
              key={key}
              id={message.id}
              text={part.text}
              messageRole={message.role}
              isBusy={isLastMessage && part.state === "streaming"}
            />
          );
        case "reasoning":
          return (
            <MessagePartReasoning
              key={key}
              id={message.id}
              text={part.text}
              isBusy={isLastMessage && i === message.parts.length - 1}
            />
          );

        case "steering-message":
          return <MessagePartSteering key={key} part={part} />;
        case "step-start":
          return <MessagePartStepStart key={key} />;
        case "file":
          return <MessagePartFile key={key} file={part} />;
        case "custom":
          return null;
        case "dynamic-tool":
          return <MessagePartDynamicTool key={key} part={part} />;
        default:
          if (isCompactionPart(part)) {
            return <MessagePartCompaction key={key} part={part} isLastMessage={isLastMessage} />;
          }

          if (part.type.startsWith("tool-")) {
            return <MessageToolHandler key={key} part={{ ...part }} />; // Using a spread operator to ensure React.memo will get a new instance of part
          }

          return <MessagePartFallback key={key} {...part} />;
      }
    };

    return <MessagePartList message={message} isBusy={isStreaming} renderPart={renderPart} />;
  }, [isLastMessage, isStreaming, message]);

  const content = (
    <>
      {renderedParts}
      <MessageLoadingIndicator
        mode="inMessage"
        isLastMessage={isLastMessage}
        messageRole={message.role}
      />
    </>
  );

  if (isEditing) {
    return <UserMessageEditor message={message} onClose={handleCloseEditor} />;
  }

  return (
    <MessageGroup
      getContentToCopy={getCopyContent}
      getContentToSpeak={getTextToSpeechContent}
      hasContentToSpeak={message.parts.some(
        (part) => part.type === "text" && /\S/.test((part as TextUIPart).text),
      )}
      messageRole={message.role}
      messageId={message.id}
      message={message}
      onEdit={
        message.role === "user" && message.parts.some((part) => part.type === "text")
          ? handleEdit
          : undefined
      }
      onBranch={activeChatId ? handleBranch : undefined}
    >
      {content}
    </MessageGroup>
  );
};

export const MessageParts = memo(MessagePartsInternal);
MessageParts.displayName = "MessageParts";
