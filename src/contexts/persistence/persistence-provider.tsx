import type { UIMessage } from "ai";
import { generateId } from "ai";
import { useAtom, useSetAtom } from "jotai";
import debounce from "lodash.debounce";
import React, { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { DEFAULT_MODEL_CONFIG, type ModelConfig } from "@/hooks/ai/use-model-catalog";
import { chatIdsAtom, chatUpdateTriggerAtom } from "@/lib/jotai/atoms";
import { lastVacuumTimestampAtom } from "@/lib/jotai/device-atoms";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { getLogger } from "@/lib/logger";
import { loadProjects } from "@/lib/projects";
import { removeChatSidePanel } from "@/lib/side-panel";
import {
  type ChatSearchResult,
  chatStorage,
  enqueueWrite,
  type StoredChat,
} from "@/lib/storage/chat-storage";
import { chatSyncManager } from "@/lib/sync/chat-sync-manager";

import { PersistenceContext } from "./persistence-context";

const logger = getLogger(import.meta.url);

export interface ChatMetadata {
  title: string;
  titleState?: "generating" | "generated" | "error";
  modelId?: string;
  modelConfig?: ModelConfig;
  branchOf?: string;
  scheduledAgentId?: string;
  scheduledAgentTitle?: string;
  projectId?: string;
  createdAt?: number;
  updatedAt?: number;
  lastMessageAt?: number;
}

export interface ChatData extends ChatMetadata {
  messages: UIMessage[];
}

export interface PersistenceContextType {
  isMetadataLoaded: boolean;
  getNewChatModelId: () => string | null;
  saveNewChatModelId: (modelId: string) => void;
  getNewChatModelConfig: () => ModelConfig;
  saveNewChatModelConfig: (config: ModelConfig) => void;
  createChat: (
    modelId: string,
    modelConfig?: ModelConfig,
    extra?: Pick<ChatMetadata, "scheduledAgentId" | "scheduledAgentTitle" | "projectId">,
  ) => string;
  loadChatMessages: (id: string) => Promise<UIMessage[]>;
  loadChatMetadata: (id: string) => ChatMetadata;
  loadFullChatData: (id: string) => Promise<ChatData>;
  saveChat: (params: { chatId: string; messages: UIMessage[] }) => void;
  markChatMessageSent: (chatId: string) => void;
  saveChatModel: (params: { chatId: string; modelId: string }) => void;
  saveChatModelConfig: (params: { chatId: string; modelConfig: ModelConfig }) => void;
  saveChatTitleState: (params: {
    chatId: string;
    titleState: "generating" | "generated" | "error";
    title?: string;
  }) => void;
  saveChatTitle: (params: { chatId: string; title: string }) => void;
  setChatsProject: (chatIds: string[], projectId: string | undefined) => void;
  deleteChat: (chatId: string) => void;
  bulkDeleteChats: (chatIds: string[]) => void;
  bulkExportChats: (chatIds: string[]) => Promise<ChatData[]>;
  searchChats: (query: string, rawOperators?: boolean) => Promise<ChatSearchResult[]>;
  branchChat: (params: {
    originalChatId: string;
    branchFromMessageId: string;
    messages: UIMessage[];
  }) => string;
}

const NEW_CHAT_MODEL_ID_KEY = "new-chat-model-id";
const NEW_CHAT_MODEL_CONFIG_KEY = "new-chat-model-config";

function getDefaultMetadata(): ChatMetadata {
  return {
    title: "New chat",
    titleState: undefined,
    modelId: undefined,
    modelConfig: undefined,
    branchOf: undefined,
    scheduledAgentId: undefined,
    scheduledAgentTitle: undefined,
    projectId: undefined,
    createdAt: undefined,
    updatedAt: undefined,
  };
}

function createTimestampedMetadata(metadata: ChatMetadata): ChatMetadata {
  const now = Date.now();
  return {
    ...metadata,
    createdAt: metadata.createdAt ?? now,
    updatedAt: metadata.updatedAt ?? now,
  };
}

function touchMetadata(metadata: ChatMetadata): ChatMetadata {
  const now = Date.now();
  return {
    ...metadata,
    createdAt: metadata.createdAt ?? now,
    updatedAt: now,
  };
}

export const PersistenceProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const setChatIds = useSetAtom(chatIdsAtom);
  const setChatUpdateTrigger = useSetAtom(chatUpdateTriggerAtom);
  const [lastVacuumTimestamp, setLastVacuumTimestamp] = useAtom(lastVacuumTimestampAtom);
  const [chatSort] = useAtom(settingAtoms.CHAT_SORT);

  const metadataCacheRef = useRef<Map<string, ChatMetadata>>(new Map());
  const cacheVersionRef = useRef(0);
  const [isMetadataLoaded, setIsMetadataLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadInitialData = async () => {
      const [storedChats] = await Promise.all([chatStorage.listChats(chatSort), loadProjects()]);

      if (cancelled) return;

      const cache = new Map<string, ChatMetadata>();
      for (const { id, metadata } of storedChats) {
        cache.set(id, metadata);
      }

      metadataCacheRef.current = cache;
      setChatIds(storedChats.map(({ id }) => id));
      setIsMetadataLoaded(true);
    };

    void loadInitialData();

    return () => {
      cancelled = true;
    };
  }, [chatSort, setChatIds]);

  useEffect(() => {
    let cancelled = false;
    const reload = debounce(async () => {
      try {
        let version: number;
        let storedChats: StoredChat[];
        do {
          version = cacheVersionRef.current;
          await enqueueWrite(async () => undefined);
          storedChats = await chatStorage.listChats(chatSort);
          if (cancelled) return;
        } while (version !== cacheVersionRef.current);
        const cache = new Map<string, ChatMetadata>();
        for (const { id, metadata } of storedChats) {
          cache.set(id, metadata);
        }
        metadataCacheRef.current = cache;
        setChatIds(storedChats.map(({ id }) => id));
        setChatUpdateTrigger((prev) => prev + 1);
      } catch (error) {
        logger.error("Failed to reload chats after sync", error);
      }
    }, 300);
    const unsubscribe = chatSyncManager.onRemoteChange(({ deleted }) => {
      for (const id of deleted) removeChatSidePanel(id);
      void reload();
    });
    return () => {
      cancelled = true;
      reload.cancel();
      unsubscribe();
    };
  }, [chatSort, setChatIds, setChatUpdateTrigger]);

  useEffect(() => {
    void chatStorage.removeItem("chat-ids").catch((error) => {
      logger.error("Failed to remove legacy chat ID list", error);
    });
  }, []);

  useEffect(() => {
    void chatStorage
      .performStartupMaintenance()
      .then(() => chatStorage.ensureSearchIndexConsistency())
      .then(() => {
        const oneDayMs = 24 * 60 * 60 * 1000;
        if (Date.now() - lastVacuumTimestamp > oneDayMs) {
          return chatStorage.vacuum().then(() => {
            setLastVacuumTimestamp(Date.now());
          });
        }
      })
      .catch((error) => {
        logger.error("Failed to run chat storage startup maintenance", error);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getMetadata = useCallback((id: string): ChatMetadata => {
    return metadataCacheRef.current.get(id) ?? { ...getDefaultMetadata() };
  }, []);

  const setMetadata = useCallback((id: string, metadata: ChatMetadata) => {
    cacheVersionRef.current++;
    metadataCacheRef.current.set(id, metadata);
  }, []);

  const removeMetadata = useCallback((id: string) => {
    cacheVersionRef.current++;
    metadataCacheRef.current.delete(id);
  }, []);

  const getNewChatModelId = useCallback(() => {
    try {
      return localStorage.getItem(NEW_CHAT_MODEL_ID_KEY);
    } catch (error) {
      logger.error("Failed to get new chat model ID from localStorage", error);
      return null;
    }
  }, []);

  const saveNewChatModelId = useCallback((modelId: string) => {
    try {
      localStorage.setItem(NEW_CHAT_MODEL_ID_KEY, modelId);
    } catch (error) {
      logger.error("Failed to save new chat model ID to localStorage", error);
    }
  }, []);

  const getNewChatModelConfig = useCallback((): ModelConfig => {
    try {
      const saved = localStorage.getItem(NEW_CHAT_MODEL_CONFIG_KEY);
      if (saved) {
        return { ...JSON.parse(saved), compactionThreshold: undefined };
      }
      return DEFAULT_MODEL_CONFIG;
    } catch (error) {
      logger.error("Failed to get new chat model config from localStorage", error);
      return DEFAULT_MODEL_CONFIG;
    }
  }, []);

  const saveNewChatModelConfig = useCallback((config: ModelConfig) => {
    try {
      localStorage.setItem(NEW_CHAT_MODEL_CONFIG_KEY, JSON.stringify(config));
    } catch (error) {
      logger.error("Failed to save new chat model config to localStorage", error);
    }
  }, []);

  const persistMetadata = useCallback((id: string, metadata: ChatMetadata) => {
    void chatStorage.setChatMetadata(id, metadata).catch((error) => {
      logger.error(`Failed to persist chat metadata ${id}`, error);
    });
  }, []);

  const persistMessages = useCallback((id: string, messages: UIMessage[]) => {
    void chatStorage.setChatMessages(id, messages).catch((error) => {
      logger.error(`Failed to persist chat messages ${id}`, error);
    });
  }, []);

  const createChat = useCallback(
    (
      modelId: string,
      modelConfig: ModelConfig = DEFAULT_MODEL_CONFIG,
      extra?: Pick<ChatMetadata, "scheduledAgentId" | "scheduledAgentTitle" | "projectId">,
    ) => {
      const id = generateId();
      const metadata = createTimestampedMetadata({
        title: "New chat",
        titleState: undefined,
        modelId,
        modelConfig,
        branchOf: undefined,
        ...extra,
      });
      setMetadata(id, metadata);
      persistMetadata(id, metadata);
      persistMessages(id, []);
      void chatStorage.updateFtsIndex(id, metadata.title, []).catch((error) => {
        logger.error(`Failed to update FTS index ${id}`, error);
      });
      setChatIds((currentChatIds) => {
        return currentChatIds.includes(id) ? currentChatIds : [id, ...currentChatIds];
      });
      setChatUpdateTrigger((prev) => prev + 1);
      return id;
    },
    [setChatIds, setChatUpdateTrigger, setMetadata, persistMetadata, persistMessages],
  );

  const loadChatMetadata = useCallback(
    (id: string): ChatMetadata => {
      return getMetadata(id);
    },
    [getMetadata],
  );

  const loadChatMessages = useCallback(async (id: string) => {
    try {
      const messages = await chatStorage.getChatMessages(id);
      if (messages) return messages;
      logger.warn(`No chat found for id: ${id}`);
      return [];
    } catch (error) {
      logger.error(`Failed to load chat messages ${id}`, error);
      return [];
    }
  }, []);

  const loadFullChatData = useCallback(async (id: string): Promise<ChatData> => {
    try {
      const [metadata, messages] = await Promise.all([
        chatStorage.getChatMetadata(id),
        chatStorage.getChatMessages(id),
      ]);
      if (metadata) {
        return { ...metadata, messages: messages ?? [] };
      }
      logger.warn(`No chat found for id: ${id}`);
      return { messages: [], ...getDefaultMetadata() };
    } catch (error) {
      logger.error(`Failed to load full chat data ${id}`, error);
      return { messages: [], ...getDefaultMetadata() };
    }
  }, []);

  const saveChat = useCallback(
    ({ chatId, messages }: { chatId: string; messages: UIMessage[] }) => {
      try {
        const updatedMetadata = touchMetadata({
          ...getMetadata(chatId),
        });

        setMetadata(chatId, updatedMetadata);
        persistMetadata(chatId, updatedMetadata);
        persistMessages(chatId, messages);
        void chatStorage.updateFtsIndex(chatId, updatedMetadata.title, messages).catch((error) => {
          logger.error(`Failed to update FTS index ${chatId}`, error);
        });
        setChatUpdateTrigger((prev) => prev + 1);
      } catch (error) {
        logger.error(`Failed to save chat ${chatId}`, error);
      }
    },
    [getMetadata, setMetadata, persistMetadata, persistMessages, setChatUpdateTrigger],
  );

  const markChatMessageSent = useCallback(
    (chatId: string) => {
      const metadata = touchMetadata({ ...getMetadata(chatId), lastMessageAt: Date.now() });
      setMetadata(chatId, metadata);
      persistMetadata(chatId, metadata);
      setChatUpdateTrigger((prev) => prev + 1);
    },
    [getMetadata, setMetadata, persistMetadata, setChatUpdateTrigger],
  );

  const saveChatModel = useCallback(
    ({ chatId, modelId }: { chatId: string; modelId: string }) => {
      try {
        const updated = touchMetadata({ ...getMetadata(chatId), modelId });
        setMetadata(chatId, updated);
        persistMetadata(chatId, updated);
        setChatUpdateTrigger((prev) => prev + 1);
      } catch (error) {
        logger.error(`Failed to save chat model ${chatId}`, error);
      }
    },
    [getMetadata, setMetadata, persistMetadata, setChatUpdateTrigger],
  );

  const saveChatModelConfig = useCallback(
    ({ chatId, modelConfig }: { chatId: string; modelConfig: ModelConfig }) => {
      try {
        const updated = touchMetadata({ ...getMetadata(chatId), modelConfig });
        setMetadata(chatId, updated);
        persistMetadata(chatId, updated);
        setChatUpdateTrigger((prev) => prev + 1);
      } catch (error) {
        logger.error(`Failed to save chat model config ${chatId}`, error);
      }
    },
    [getMetadata, setMetadata, persistMetadata, setChatUpdateTrigger],
  );

  const saveChatTitleState = useCallback(
    ({
      chatId,
      titleState,
      title,
    }: {
      chatId: string;
      titleState: "generating" | "generated" | "error";
      title?: string;
    }) => {
      try {
        const updated = touchMetadata({
          ...getMetadata(chatId),
          titleState,
          ...(title !== undefined && { title }),
        });
        setMetadata(chatId, updated);
        persistMetadata(chatId, updated);
        if (title !== undefined) {
          void chatStorage.updateFtsTitle(chatId, title).catch((error) => {
            logger.error(`Failed to update FTS title ${chatId}`, error);
          });
        }
        setChatUpdateTrigger((prev) => prev + 1);
      } catch (error) {
        logger.error(`Failed to save chat title state ${chatId}`, error);
      }
    },
    [getMetadata, setMetadata, persistMetadata, setChatUpdateTrigger],
  );

  const saveChatTitle = useCallback(
    ({ chatId, title }: { chatId: string; title: string }) => {
      try {
        const updated = touchMetadata({
          ...getMetadata(chatId),
          title,
          titleState: "generated",
        });
        setMetadata(chatId, updated);
        persistMetadata(chatId, updated);
        void chatStorage.updateFtsTitle(chatId, title).catch((error) => {
          logger.error(`Failed to update FTS title ${chatId}`, error);
        });
        setChatUpdateTrigger((prev) => prev + 1);
      } catch (error) {
        logger.error(`Failed to save chat title ${chatId}`, error);
      }
    },
    [getMetadata, setMetadata, persistMetadata, setChatUpdateTrigger],
  );

  const setChatsProject = useCallback(
    (chatIds: string[], projectId: string | undefined) => {
      for (const chatId of chatIds) {
        const updated = { ...getMetadata(chatId), projectId };
        setMetadata(chatId, updated);
        persistMetadata(chatId, updated);
      }
      setChatUpdateTrigger((prev) => prev + 1);
    },
    [getMetadata, setMetadata, persistMetadata, setChatUpdateTrigger],
  );

  const deleteChat = useCallback(
    (chatId: string) => {
      try {
        void chatStorage.deleteChat(chatId).catch((error) => {
          logger.error(`Failed to delete chat ${chatId}`, error);
        });
        removeMetadata(chatId);
        removeChatSidePanel(chatId);
        setChatIds((currentChatIds) => {
          return currentChatIds.filter((id: string) => id !== chatId);
        });
        setChatUpdateTrigger((prev) => prev + 1);
      } catch (error) {
        logger.error(`Failed to delete chat ${chatId}`, error);
      }
    },
    [setChatIds, setChatUpdateTrigger, removeMetadata],
  );

  const bulkDeleteChats = useCallback(
    (chatIds: string[]) => {
      try {
        void chatStorage.bulkDeleteChats(chatIds).catch((error) => {
          logger.error("Failed to bulk delete chats from storage", error);
        });
        for (const id of chatIds) {
          removeMetadata(id);
          removeChatSidePanel(id);
        }
        const deletedIds = new Set(chatIds);
        setChatIds((currentChatIds) => {
          return currentChatIds.filter((id: string) => !deletedIds.has(id));
        });
        setChatUpdateTrigger((prev) => prev + 1);
      } catch (error) {
        logger.error("Failed to bulk delete chats", error);
      }
    },
    [setChatIds, setChatUpdateTrigger, removeMetadata],
  );

  const bulkExportChats = useCallback(
    async (chatIds: string[]): Promise<ChatData[]> => {
      return Promise.all(chatIds.map((id) => loadFullChatData(id)));
    },
    [loadFullChatData],
  );

  const searchChats = useCallback(
    async (query: string, rawOperators?: boolean): Promise<ChatSearchResult[]> => {
      return chatStorage.searchChats(query, rawOperators);
    },
    [],
  );

  const branchChat = useCallback(
    ({
      originalChatId,
      branchFromMessageId,
      messages,
    }: {
      originalChatId: string;
      branchFromMessageId: string;
      messages: UIMessage[];
    }) => {
      try {
        const originalMetadata = getMetadata(originalChatId);

        const branchIndex = messages.findIndex((m: UIMessage) => m.id === branchFromMessageId);

        if (branchIndex === -1) {
          throw new Error(
            `Message with ID ${branchFromMessageId} not found in chat ${originalChatId}.`,
          );
        }

        const branchedMessages = messages.slice(0, branchIndex + 1);

        const newId = generateId();
        const newMetadata = createTimestampedMetadata({
          title: originalMetadata.title,
          titleState: "generated",
          modelId: originalMetadata.modelId,
          modelConfig: originalMetadata.modelConfig || DEFAULT_MODEL_CONFIG,
          branchOf: originalChatId,
          projectId: originalMetadata.projectId,
        });

        setMetadata(newId, newMetadata);
        persistMetadata(newId, newMetadata);
        persistMessages(newId, branchedMessages);
        void chatStorage
          .updateFtsIndex(newId, newMetadata.title, branchedMessages)
          .catch((error) => {
            logger.error(`Failed to update FTS index ${newId}`, error);
          });

        setChatIds((currentChatIds) => {
          return currentChatIds.includes(newId) ? currentChatIds : [newId, ...currentChatIds];
        });
        setChatUpdateTrigger((prev) => prev + 1);

        logger.verbose(`Chat ${originalChatId} branched to new chat ${newId}`);
        return newId;
      } catch (error) {
        logger.error("Failed to branch chat", error);
        throw new Error("Failed to branch chat.", { cause: error });
      }
    },
    [getMetadata, setMetadata, persistMetadata, persistMessages, setChatIds, setChatUpdateTrigger],
  );

  const contextValue = useMemo<PersistenceContextType>(
    () => ({
      isMetadataLoaded,
      getNewChatModelId,
      saveNewChatModelId,
      getNewChatModelConfig,
      saveNewChatModelConfig,
      createChat,
      loadChatMessages,
      loadChatMetadata,
      loadFullChatData,
      saveChat,
      markChatMessageSent,
      saveChatModel,
      saveChatModelConfig,
      saveChatTitleState,
      saveChatTitle,
      setChatsProject,
      deleteChat,
      bulkDeleteChats,
      bulkExportChats,
      searchChats,
      branchChat,
    }),
    [
      isMetadataLoaded,
      getNewChatModelId,
      saveNewChatModelId,
      getNewChatModelConfig,
      saveNewChatModelConfig,
      createChat,
      loadChatMessages,
      loadChatMetadata,
      loadFullChatData,
      saveChat,
      markChatMessageSent,
      saveChatModel,
      saveChatModelConfig,
      saveChatTitleState,
      saveChatTitle,
      setChatsProject,
      deleteChat,
      bulkDeleteChats,
      bulkExportChats,
      searchChats,
      branchChat,
    ],
  );

  return <PersistenceContext.Provider value={contextValue}>{children}</PersistenceContext.Provider>;
};
