import type { UIMessage } from "ai";

import { cn } from "@/lib/utils";

import { MessageActionRow } from "./action-row";

export const MessageGroup = ({
  children,
  messageRole,
  getContentToCopy,
  getContentToSpeak,
  hasContentToSpeak,
  messageId,
  message,
  onEdit,
  onBranch,
}: {
  children: React.ReactNode;
  messageRole: UIMessage["role"];
  getContentToCopy: () => string;
  getContentToSpeak: () => string;
  hasContentToSpeak: boolean;
  messageId: UIMessage["id"];
  message: UIMessage;
  onEdit?: () => void;
  onBranch?: () => void;
}) => {
  return (
    <div
      className={cn(
        "group/message flex w-full max-w-full flex-col wrap-anywhere",
        messageRole === "user" ? "items-end" : "items-start",
      )}
    >
      <div
        className={cn(
          "flex flex-col gap-2 rounded-xl",
          messageRole === "user"
            ? "bg-secondary text-secondary-foreground max-w-3/4 px-3 py-2"
            : "p-2 pr-0 pb-0 w-full",
        )}
      >
        {children}
      </div>
      <MessageActionRow
        getContentToCopy={getContentToCopy}
        getContentToSpeak={getContentToSpeak}
        hasContentToSpeak={hasContentToSpeak}
        messageRole={messageRole}
        messageId={messageId}
        message={message}
        onEdit={onEdit}
        onBranch={onBranch}
      />
    </div>
  );
};
