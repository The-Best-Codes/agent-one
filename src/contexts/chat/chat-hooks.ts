import type { UIMessage, UseChatHelpers } from "@ai-sdk/react";
import { useContext } from "react";

import type { ChatMetadata } from "@/contexts/persistence/persistence-provider";
import type { ModelConfig } from "@/hooks/ai/use-model-catalog";

import {
  ChatApprovalHandlerContext,
  ChatFunctionsContext,
  ChatGetFunctionsContext,
  ChatGetMessagesContext,
  ChatLoadingContext,
  ChatMessagesContext,
  ChatMessagesReadyContext,
  ChatMetadataContext,
  ChatStatusContext,
} from "./chat-context";

export type ChatMessagesContextType = UIMessage[];
export type ChatStatusContextType = Pick<UseChatHelpers<UIMessage>, "status" | "error">;
export type ChatMetadataContextType = ChatMetadata;
export type ChatFunctionsContextType = Pick<
  UseChatHelpers<UIMessage>,
  | "sendMessage"
  | "addToolOutput"
  | "addToolApprovalResponse"
  | "regenerate"
  | "clearError"
  | "resumeStream"
  | "stop"
  | "setMessages"
> & {
  compact: () => Promise<void>;
  updateMcpAppModelContext: (viewId: string, context: unknown) => void;
  programmaticNewChat: (params: {
    message: string;
    modelId?: string | null;
    modelConfig?: ModelConfig | null;
    scheduledAgent?: { id: string; title: string };
  }) => Promise<string | null>;
};

export type ChatApprovalHandler = (args: {
  id: string;
  approved: boolean;
  reason?: string;
}) => Promise<void>;

export type ChatGetMessagesContextType = () => UIMessage[];
export type ChatGetFunctionsContextType = () => ChatFunctionsContextType;

export const useChatMessages = (): ChatMessagesContextType => {
  const context = useContext(ChatMessagesContext);
  if (context === undefined) {
    throw new Error("useChatMessages must be used within a ChatProvider");
  }
  return context;
};

export const useChatStatus = (): ChatStatusContextType => {
  const context = useContext(ChatStatusContext);
  if (context === undefined) {
    throw new Error("useChatStatus must be used within a ChatProvider");
  }
  return context;
};

export const useChatLoading = (): boolean => {
  return useContext(ChatLoadingContext);
};

export const useAreChatMessagesReady = (): boolean => {
  return useContext(ChatMessagesReadyContext);
};

export const useChatMetadata = (): ChatMetadataContextType => {
  const context = useContext(ChatMetadataContext);
  if (context === undefined) {
    throw new Error("useChatMetadata must be used within a ChatProvider");
  }
  return context;
};

export const useChatFunctions = (): ChatFunctionsContextType => {
  const context = useContext(ChatFunctionsContext);
  if (context === undefined) {
    throw new Error("useChatFunctions must be used within a ChatProvider");
  }
  return context;
};

export const useGetChatMessages = (): ChatGetMessagesContextType => {
  const context = useContext(ChatGetMessagesContext);
  if (context === undefined) {
    throw new Error("useGetChatMessages must be used within a ChatProvider");
  }
  return context;
};

export const useGetChatFunctions = (): ChatGetFunctionsContextType => {
  const context = useContext(ChatGetFunctionsContext);
  if (context === undefined) {
    throw new Error("useGetChatFunctions must be used within a ChatProvider");
  }
  return context;
};

export const useChatApprovalHandler = (): ChatApprovalHandler | undefined => {
  return useContext(ChatApprovalHandlerContext);
};
