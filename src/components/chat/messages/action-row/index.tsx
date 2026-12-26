import type { UIMessage } from "ai";
import { useAtom, useAtomValue } from "jotai";

import { CopyButton } from "@/components/common/copy-button";
import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import type { ChatMessageMetadata } from "@/lib/ai/chat-usage";
import { isTtsProviderConfigured, normalizeTtsSettings } from "@/lib/ai/tts";
import { apiKeyAtomFamily } from "@/lib/jotai/api-key-atoms";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { cn } from "@/lib/utils";

import { EditButton } from "./edit-button";
import { MessageMenu } from "./message-menu";
import { MessageTime } from "./message-time";
import { RetryButton } from "./retry-button";
import { TtsButton } from "./tts-button";

export const MessageActionRow = ({
  getContentToCopy,
  getContentToSpeak,
  hasContentToSpeak,
  messageRole,
  messageId,
  message,
  onEdit,
  onBranch,
}: {
  getContentToCopy: () => string;
  getContentToSpeak: () => string;
  hasContentToSpeak: boolean;
  messageRole: UIMessage["role"];
  messageId: UIMessage["id"];
  message: UIMessage;
  onEdit?: () => void;
  onBranch?: () => void;
}) => {
  const [showMessageActionRow] = useAtom(settingAtoms.SHOW_MESSAGE_ACTION_ROW);
  const createdAt = (message.metadata as ChatMessageMetadata | undefined)?.createdAt;
  const time = createdAt !== undefined && <MessageTime timestamp={createdAt} />;

  return (
    <div
      className={cn(
        "text-muted-foreground mt-1 flex items-center transition-opacity duration-200",
        messageRole !== "user" && "ml-1",
        {
          "opacity-0 group-hover/message:opacity-100 has-focus-visible:opacity-100 has-aria-expanded:opacity-100 pointer-coarse:opacity-100":
            showMessageActionRow === "hover",
          "opacity-100": showMessageActionRow === "always",
          hidden: showMessageActionRow === "never",
        },
      )}
    >
      <>
        {messageRole === "user" && time}
        <AdaptiveTooltip>
          <AdaptiveTooltipTrigger asChild>
            <div className="flex">
              <CopyButton
                className="size-6"
                variants={{
                  idle: "ghost",
                  copying: "ghost",
                  success: "ghost",
                  error: "ghost",
                }}
                text={getContentToCopy}
                size="icon-sm"
              />
            </div>
          </AdaptiveTooltipTrigger>
          <AdaptiveTooltipContent side="bottom">Copy message</AdaptiveTooltipContent>
        </AdaptiveTooltip>

        {messageRole === "assistant" && hasContentToSpeak ? (
          <TtsAction messageId={messageId} getText={getContentToSpeak} />
        ) : null}

        {messageRole === "assistant" && (
          <AdaptiveTooltip>
            <AdaptiveTooltipTrigger asChild>
              <div className="flex">
                <RetryButton messageId={messageId} className="size-6" />
              </div>
            </AdaptiveTooltipTrigger>
            <AdaptiveTooltipContent side="bottom">Regenerate response</AdaptiveTooltipContent>
          </AdaptiveTooltip>
        )}
        {onEdit && (
          <AdaptiveTooltip>
            <AdaptiveTooltipTrigger asChild>
              <div className="flex">
                <EditButton onEdit={onEdit} className="size-6" />
              </div>
            </AdaptiveTooltipTrigger>
            <AdaptiveTooltipContent side="bottom">Edit message</AdaptiveTooltipContent>
          </AdaptiveTooltip>
        )}
        {onBranch && messageRole === "assistant" && (
          <MessageMenu message={message} onBranch={onBranch} />
        )}
        {messageRole !== "user" && time}
      </>
    </div>
  );
};

function TtsAction({ messageId, getText }: { messageId: string; getText: () => string }) {
  const rawTtsSettings = useAtomValue(settingAtoms.TTS);
  const ttsSettings = normalizeTtsSettings(rawTtsSettings);
  const apiKeys = {
    openai: useAtomValue(apiKeyAtomFamily("tts-openai")),
    elevenlabs: useAtomValue(apiKeyAtomFamily("tts-elevenlabs")),
    google: useAtomValue(apiKeyAtomFamily("tts-google")),
  };

  if (!isTtsProviderConfigured(ttsSettings, apiKeys)) {
    return null;
  }

  return (
    <AdaptiveTooltip>
      <AdaptiveTooltipTrigger asChild>
        <div className="flex">
          <TtsButton messageId={messageId} getText={getText} className="size-6" />
        </div>
      </AdaptiveTooltipTrigger>
      <AdaptiveTooltipContent side="bottom">Read aloud</AdaptiveTooltipContent>
    </AdaptiveTooltip>
  );
}
