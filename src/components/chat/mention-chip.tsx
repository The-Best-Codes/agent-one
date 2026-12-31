import { useSidePanelChatId } from "@/contexts/side-panel/side-panel-hooks";
import {
  type ChatMention,
  getMentionDisplay,
  getMentionPath,
  MENTION_CHIP_CLASS,
  MENTION_ICON_CLASS,
} from "@/lib/chat-mentions";
import { openFilePreview } from "@/lib/file-preview";
import { cn } from "@/lib/utils";

export const MentionChip = ({ mention }: { mention: ChatMention }) => {
  const chatId = useSidePanelChatId();
  const { label, title, iconSvg } = getMentionDisplay(mention);
  const path = getMentionPath(mention);
  const Chip = path ? "button" : "span";

  return (
    <Chip
      type={path ? "button" : undefined}
      title={title}
      data-mention={mention.kind}
      onClick={path ? () => openFilePreview(path, chatId) : undefined}
      className={cn(
        MENTION_CHIP_CLASS,
        "group-data-tinted/message:bg-current/15 group-data-tinted/message:text-current",
        path && "hover:bg-primary/25 group-data-tinted/message:hover:bg-current/25 cursor-pointer",
      )}
    >
      <span
        className={cn(MENTION_ICON_CLASS, "group-data-tinted/message:text-current")}
        dangerouslySetInnerHTML={{ __html: iconSvg }}
      />
      <span className="truncate">{label}</span>
    </Chip>
  );
};
