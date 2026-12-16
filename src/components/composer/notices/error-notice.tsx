import { IconPlayerPlay, IconX } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { useChatFunctions, useChatStatus } from "@/contexts/chat/chat-hooks";
import { useModelCatalog } from "@/hooks/ai/use-model-catalog";
import { getAiErrorMessageUx } from "@/lib/error/ai-error-messages";

export const ComposerErrorNotice = ({ onRetry }: { onRetry?: () => void }) => {
  const { error } = useChatStatus();
  const { resumeStream, clearError } = useChatFunctions();
  const { hasAvailableModels } = useModelCatalog();

  if (!error) {
    return null;
  }

  const { message: displayMessage, description: displayDescription } = getAiErrorMessageUx(
    error.message,
  );

  return (
    <div className="bg-destructive/20 border-destructive text-foreground mb-0 flex w-full flex-row items-center justify-between gap-2 rounded-none border p-2 @lg/chat:mb-2 @lg/chat:rounded-md">
      <div className="flex max-h-24 w-full flex-col items-start overflow-auto">
        {displayMessage && <h3 className="text-lg font-bold">{displayMessage}</h3>}
        {displayDescription && <span className="text-base">{displayDescription}</span>}
      </div>
      <div className="flex flex-row items-center gap-2">
        <Button
          onClick={() => {
            void resumeStream();
            onRetry?.();
          }}
          disabled={!hasAvailableModels}
        >
          <IconPlayerPlay data-icon="inline-start" />
          Resume
        </Button>
        <Button title="Ignore error" size="icon" onClick={() => clearError()} variant="outline">
          <IconX />
        </Button>
      </div>
    </div>
  );
};
