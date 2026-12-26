import type { UIMessage } from "ai";
import { useAtomValue } from "jotai";

import { settingAtoms } from "@/lib/jotai/settings-atoms";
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
  const tintMessageBubbles = useAtomValue(settingAtoms.TINT_MESSAGE_BUBBLES);
  const isTinted = messageRole === "user" && tintMessageBubbles;

  return (
    <div
      data-tinted={isTinted || undefined}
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
          isTinted &&
            "bg-primary text-primary-foreground selection:bg-ring/60 selection:text-current [--link:currentColor]",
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
