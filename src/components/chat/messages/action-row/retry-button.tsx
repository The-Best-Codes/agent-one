import { IconRefresh } from "@tabler/icons-react";
import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import { useChatStatus, useGetChatFunctions } from "@/contexts/chat/chat-hooks";
import { useModel } from "@/contexts/model/model-hooks";

type RetryButtonProps = {
  messageId: string;
} & Omit<
  ComponentProps<typeof Button>,
  "onClick" | "disabled" | "size" | "variant" | "aria-label" | "children"
>;

export const RetryButton = ({ messageId, className, ...props }: RetryButtonProps) => {
  const getChatFunctions = useGetChatFunctions();
  const { status } = useChatStatus();
  const { currentModel } = useModel();

  const isDisabled = !currentModel || status === "streaming" || status === "submitted";

  const handleRetry = () => {
    if (!isDisabled) {
      void getChatFunctions().regenerate({ messageId });
    }
  };

  return (
    <Button
      onClick={handleRetry}
      disabled={isDisabled}
      className={className}
      size="icon-sm"
      variant="outline"
      aria-label="Regenerate response"
      {...props}
    >
      <IconRefresh data-icon="inline-start" />
    </Button>
  );
};
