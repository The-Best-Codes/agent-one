import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

const STORAGE_KEY_PREFIX = "agent-one-chat-scroll-position:";

export type ChatScrollPosition = { messageId: string; offset: number };

export const loadChatScrollPosition = (chatId: string): ChatScrollPosition | null => {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY_PREFIX + chatId);
    return stored ? (JSON.parse(stored) as ChatScrollPosition) : null;
  } catch {
    return null;
  }
};

export const saveChatScrollPosition = (chatId: string, position: ChatScrollPosition | null) => {
  try {
    if (position) sessionStorage.setItem(STORAGE_KEY_PREFIX + chatId, JSON.stringify(position));
    else sessionStorage.removeItem(STORAGE_KEY_PREFIX + chatId);
  } catch (error) {
    logger.verbose("Failed to save chat scroll position:", error);
  }
};
