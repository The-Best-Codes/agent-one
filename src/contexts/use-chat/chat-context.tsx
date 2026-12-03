import { type UseChatHelpers } from "@ai-sdk/react";
import { type UIMessage, type UITool, type UIToolInvocation } from "ai";
import { useAtomValue, useAtomValueRawSync, useSetAtom } from "jotai";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";

import { ModelContext } from "@/contexts/use-model/model-contexts";
import { useModel } from "@/contexts/use-model/model-hooks";
import { type ChatMetadata } from "@/contexts/use-persistence/persistence-context";
import { usePersistence } from "@/contexts/use-persistence/persistence-hooks";
import { useChat } from "@/hooks/ai/use-chat";
import { useModelCatalog } from "@/hooks/ai/use-model-catalog";
import { type ModelConfig, type ModelData } from "@/hooks/ai/use-model-catalog";
import { isCompactionPart } from "@/lib/ai/compaction";
import { TOOL_CANCELLED_BY_USER_SYMBOL, TOOL_INTERRUPTED_BY_ERROR_TEXT } from "@/lib/constants";
import { chatIdsAtom, chatStatusIndicatorsAtom } from "@/lib/jotai/atoms";
import { getLogger } from "@/lib/logger";
import { projectsAtom, projectsLoadedAtom } from "@/lib/projects";
import { chatSyncManager } from "@/lib/sync/chat-sync-manager";

import {
  ChatApprovalHandlerContext,
  ChatFunctionsContext,
  ChatGetFunctionsContext,
  ChatGetMessagesContext,
  ChatLoadingContext,
  ChatMessagesContext,
  ChatMetadataContext,
  ChatStatusContext,
} from "./chat-contexts";
import { ChatInstance, type ChatInstanceHelpers } from "./chat-instance";

const logger = getLogger(import.meta.url);

type ChatInstanceCollection = Map<string, ChatInstanceHelpers>;

function getDefaultChatMetadata(): ChatMetadata {
  return {
    title: "New chat",
    titleState: undefined,
    modelId: undefined,
    modelConfig: undefined,
    branchOf: undefined,
    scheduledAgentId: undefined,
    scheduledAgentTitle: undefined,
  };
}

export const MultiChatProvider = ({ children }: { children: ReactNode }) => {
  const {
    currentModel: defaultModelForNewChats,
    setModel: setDefaultModelForNewChats,
    currentModelConfig: defaultModelConfigForNewChats,
    setModelConfig: setDefaultModelConfigForNewChats,
  } = useModel();
  const {
    createChat,
    loadChatMetadata,
    loadChatMessages,
    saveChatModel,
    saveChatModelConfig,
    isMetadataLoaded,
  } = usePersistence();
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams<{ id: string }>();
  const [updateKey, setUpdateKey] = useState(0);
  const forceUpdate = useCallback(() => setUpdateKey((k) => k + 1), []);
  const chatIds = useAtomValueRawSync(chatIdsAtom);
  const projects = useAtomValue(projectsAtom);
  const projectsLoaded = useAtomValue(projectsLoadedAtom);
  const setChatStatusIndicators = useSetAtom(chatStatusIndicatorsAtom);
  const { getModelById, getChatModelById, isModelCatalogLoading } = useModelCatalog();

  // TODO: Should this use useParams from react router instead?
  const currentChatId = useMemo(() => {
    if (location.pathname.startsWith("/chat/")) {
      return params.id;
    }
    return undefined;
  }, [location.pathname, params.id]);

  const chatInstancesRef = useRef<ChatInstanceCollection>(new Map());

  const [activeChatIds, setActiveChatIds] = useState<Set<string>>(() =>
    currentChatId ? new Set([currentChatId]) : new Set(),
  );

  const [lastStatusChange, setLastStatusChange] = useState({
    id: "",
    status: "",
  });

  const loadedMessagesRef = useRef<Map<string, UIMessage[]>>(new Map());
  const [chatMessagesLoaded, setChatMessagesLoaded] = useState<Set<string>>(new Set());
  const loadVersionRef = useRef(0);
  const reloadVersionsRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    return chatSyncManager.onRemoteChange(({ updated, deleted }) => {
      if (currentChatId && deleted.includes(currentChatId)) {
        void navigate("/", { replace: true });
      }
      const changed = [...updated, ...deleted].filter((id) => loadedMessagesRef.current.has(id));
      if (changed.length === 0) return;
      for (const id of changed) {
        loadedMessagesRef.current.delete(id);
        reloadVersionsRef.current.set(id, (reloadVersionsRef.current.get(id) ?? 0) + 1);
      }
      setChatMessagesLoaded((prev) => {
        const next = new Set(prev);
        for (const id of changed) next.delete(id);
        return next;
      });
    });
  }, [currentChatId, navigate]);

  const isChatLoading = useMemo(() => {
    if (!currentChatId) return false;
    return !chatMessagesLoaded.has(currentChatId);
  }, [currentChatId, chatMessagesLoaded]);

  useEffect(() => {
    const version = ++loadVersionRef.current;

    if (!currentChatId) return;
    if (chatMessagesLoaded.has(currentChatId)) return;

    const chatIdToLoad = currentChatId;

    loadChatMessages(chatIdToLoad)
      .then((messages) => {
        if (loadVersionRef.current !== version) return;
        loadedMessagesRef.current.set(chatIdToLoad, messages);
        setChatMessagesLoaded((prev) => {
          const next = new Set(prev);
          next.add(chatIdToLoad);
          return next;
        });
      })
      .catch((error) => {
        logger.error(`Failed to load messages for chat ${chatIdToLoad}`, error);
        if (loadVersionRef.current !== version) return;
        loadedMessagesRef.current.set(chatIdToLoad, []);
        setChatMessagesLoaded((prev) => {
          const next = new Set(prev);
          next.add(chatIdToLoad);
          return next;
        });
      });
  }, [currentChatId, chatMessagesLoaded, loadChatMessages]);

  const getModelForChat = useCallback(
    (chatId: string | undefined): ModelData | undefined => {
      if (chatId) {
        const chatMetadata = loadChatMetadata(chatId);
        if (chatMetadata.modelId) {
          const chatModel = getModelById(chatMetadata.modelId);
          if (chatModel) {
            return chatModel;
          }
        }
      }
      return defaultModelForNewChats;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [defaultModelForNewChats, updateKey, getModelById],
  );

  const getConfigForChat = useCallback(
    (chatId: string | undefined): ModelConfig => {
      if (chatId) {
        const chatMetadata = loadChatMetadata(chatId);
        if (chatMetadata.modelConfig) {
          return chatMetadata.modelConfig;
        }
      }
      return defaultModelConfigForNewChats;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [defaultModelConfigForNewChats, updateKey],
  );

  const focusedModel = useMemo(
    () => getModelForChat(currentChatId),
    [currentChatId, getModelForChat],
  );

  const rawFocusedModelConfig = getConfigForChat(currentChatId);
  // Stabilize the config object to prevent context updates when content hasn't changed
  const focusedModelConfig = useMemo(
    () => rawFocusedModelConfig,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(rawFocusedModelConfig)],
  );

  const setModelForContext = useCallback(
    (modelId: string) => {
      if (currentChatId) {
        saveChatModel({ chatId: currentChatId, modelId });
        forceUpdate();
      } else {
        setDefaultModelForNewChats(modelId);
      }
    },
    [currentChatId, setDefaultModelForNewChats, forceUpdate, saveChatModel],
  );

  const setModelConfigForContext = useCallback(
    (config: ModelConfig) => {
      if (currentChatId) {
        saveChatModelConfig({ chatId: currentChatId, modelConfig: config });
        forceUpdate();
      } else {
        setDefaultModelConfigForNewChats(config);
      }
    },
    [currentChatId, setDefaultModelConfigForNewChats, forceUpdate, saveChatModelConfig],
  );

  const modelContextValue = useMemo(
    () => ({
      currentModel: focusedModel,
      setModel: setModelForContext,
      currentModelConfig: focusedModelConfig,
      setModelConfig: setModelConfigForContext,
    }),
    [focusedModel, setModelForContext, focusedModelConfig, setModelConfigForContext],
  );

  const handleInstanceUpdate = useCallback(
    (id: string, instance: ChatInstanceHelpers | null) => {
      if (instance) {
        chatInstancesRef.current.set(id, instance);
      } else {
        chatInstancesRef.current.delete(id);
      }
      if (id === currentChatId || pendingProgrammaticMessagesRef.current.has(id)) {
        forceUpdate();
      }
    },
    [currentChatId, forceUpdate],
  );

  const handleStatusChange = useCallback(
    (id: string, status: string, hasError?: boolean) => {
      setLastStatusChange({ id, status });

      if (status === "streaming" || status === "submitted") {
        setChatStatusIndicators((prev) => ({ ...prev, [id]: "loading" }));
      } else if (status === "ready" || status === "error") {
        setChatStatusIndicators((prev) => {
          const currentIndicator = prev[id];
          if (hasError) {
            return { ...prev, [id]: "error" };
          }
          if (currentIndicator === "error") {
            const { [id]: _removed, ...rest } = prev;
            // oxlint-disable-next-line typescript/no-meaningless-void-operator
            void _removed;
            return rest;
          }
          if (currentIndicator === "loading") {
            if (id === currentChatId) {
              const { [id]: _removed, ...rest } = prev;
              // oxlint-disable-next-line typescript/no-meaningless-void-operator
              void _removed;
              return rest;
            }
            return { ...prev, [id]: "unread" };
          }
          return prev;
        });
      }
    },
    [setChatStatusIndicators, currentChatId],
  );

  useEffect(() => {
    if (currentChatId) {
      setChatStatusIndicators((prev) => {
        const currentIndicator = prev[currentChatId];
        if (currentIndicator === "unread") {
          const { [currentChatId]: _removed, ...rest } = prev;
          // oxlint-disable-next-line typescript/no-meaningless-void-operator
          void _removed;
          return rest;
        }
        return prev;
      });
    }
  }, [currentChatId, setChatStatusIndicators]);

  const evictInactiveMessages = useCallback((keepIds: Set<string>) => {
    for (const id of loadedMessagesRef.current.keys()) {
      if (!keepIds.has(id)) {
        loadedMessagesRef.current.delete(id);
      }
    }
    setChatMessagesLoaded((prevLoaded) => {
      let changed = false;
      for (const id of prevLoaded) {
        if (!keepIds.has(id)) {
          changed = true;
          break;
        }
      }
      if (!changed) return prevLoaded;

      const next = new Set<string>();
      for (const id of prevLoaded) {
        if (keepIds.has(id)) {
          next.add(id);
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const newActiveIds = new Set<string>();
    if (currentChatId) {
      newActiveIds.add(currentChatId);
    }
    for (const id of pendingProgrammaticMessagesRef.current.keys()) {
      newActiveIds.add(id);
    }

    chatInstancesRef.current.forEach((instance, id) => {
      const isBusy =
        instance.status === "streaming" ||
        instance.status === "submitted" ||
        instance.status === "error";
      if (isBusy) {
        newActiveIds.add(id);
      }
    });

    evictInactiveMessages(newActiveIds);

    setActiveChatIds((prev) => {
      if (prev.size === newActiveIds.size && [...prev].every((id) => newActiveIds.has(id))) {
        return prev;
      }

      logger.verbose("Updating active chat IDs", {
        new: Array.from(newActiveIds),
      });
      return newActiveIds;
    });
  }, [currentChatId, lastStatusChange, evictInactiveMessages]);

  const defaultChat = useChat(
    defaultModelForNewChats?.getLanguageModel() ?? null,
    defaultModelForNewChats?.id ?? null,
    defaultModelForNewChats?.provider ?? null,
    defaultModelConfigForNewChats,
    defaultModelForNewChats?.contextWindow,
  );
  const pendingProgrammaticMessagesRef = useRef(
    new Map<string, { message: Parameters<typeof defaultChat.sendMessage>[0] }>(),
  );
  const queuedProgrammaticChatsRef = useRef<
    Array<{
      params: {
        message: string;
        modelId?: string | null;
        modelConfig?: ModelConfig | null;
        scheduledAgent?: { id: string; title: string };
      };
      resolve: (chatId: string | null) => void;
    }>
  >([]);

  const handleNewChatSubmit = useCallback(
    (
      message: Parameters<typeof defaultChat.sendMessage>[0],
      options?: Parameters<typeof defaultChat.sendMessage>[1],
    ) => {
      if (!focusedModel) return Promise.resolve();
      const requestedProjectId = new URLSearchParams(location.search).get("project");
      const projectId =
        !projectsLoaded || projects.some((project) => project.id === requestedProjectId)
          ? (requestedProjectId ?? undefined)
          : undefined;
      const newChatId = createChat(focusedModel.id, focusedModelConfig, { projectId });
      loadedMessagesRef.current.set(newChatId, []);
      setChatMessagesLoaded((prev) => {
        const next = new Set(prev);
        next.add(newChatId);
        return next;
      });
      void navigate(`/chat/${newChatId}`, {
        replace: true,
        state: { pendingMessage: { message, options } },
      });
      return Promise.resolve();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      navigate,
      defaultChat.sendMessage,
      focusedModel?.id,
      focusedModelConfig,
      location.search,
      projects,
      projectsLoaded,
    ],
  );

  const createProgrammaticChat = useCallback(
    ({
      message,
      modelId,
      modelConfig,
      scheduledAgent,
    }: {
      message: string;
      modelId?: string | null;
      modelConfig?: ModelConfig | null;
      scheduledAgent?: { id: string; title: string };
    }) => {
      const trimmedMessage = message.trim();
      if (!trimmedMessage) return null;
      const requestedModel = modelId ? getChatModelById(modelId) : undefined;
      const model = requestedModel ?? defaultModelForNewChats;
      if (!model) return null;
      const config = modelConfig ?? defaultModelConfigForNewChats;
      const newChatId = createChat(
        model.id,
        config,
        scheduledAgent
          ? {
              scheduledAgentId: scheduledAgent.id,
              scheduledAgentTitle: scheduledAgent.title,
            }
          : undefined,
      );
      loadedMessagesRef.current.set(newChatId, []);
      pendingProgrammaticMessagesRef.current.set(newChatId, {
        message: { text: trimmedMessage },
      });
      setChatMessagesLoaded((prev) => new Set(prev).add(newChatId));
      void navigate(`/chat/${newChatId}`);
      return newChatId;
    },
    [
      createChat,
      defaultModelConfigForNewChats,
      defaultModelForNewChats,
      getChatModelById,
      navigate,
    ],
  );

  const isProgrammaticChatReady = isMetadataLoaded && !isModelCatalogLoading;

  const programmaticNewChat = useCallback(
    (params: {
      message: string;
      modelId?: string | null;
      modelConfig?: ModelConfig | null;
      scheduledAgent?: { id: string; title: string };
    }) => {
      if (isProgrammaticChatReady) {
        return Promise.resolve(createProgrammaticChat(params));
      }

      return new Promise<string | null>((resolve) => {
        queuedProgrammaticChatsRef.current.push({ params, resolve });
      });
    },
    [createProgrammaticChat, isProgrammaticChatReady],
  );

  useEffect(() => {
    if (!isProgrammaticChatReady || queuedProgrammaticChatsRef.current.length === 0) return;

    const queuedChats = queuedProgrammaticChatsRef.current.splice(0);
    for (const { params, resolve } of queuedChats) {
      resolve(createProgrammaticChat(params));
    }
  }, [createProgrammaticChat, isProgrammaticChatReady]);

  const isNewChat = !currentChatId;
  const focusedChatInstance = currentChatId
    ? chatInstancesRef.current.get(currentChatId)
    : undefined;
  const lastFocusedChatInstanceRef = useRef<ChatInstanceHelpers | undefined>(undefined);

  if (focusedChatInstance) {
    lastFocusedChatInstanceRef.current = focusedChatInstance;
  } else if (!currentChatId) {
    lastFocusedChatInstanceRef.current = undefined;
  }

  const stableFocusedChatInstance = focusedChatInstance ?? lastFocusedChatInstanceRef.current;

  useEffect(() => {
    const pendingState = location.state?.pendingMessage;
    if (pendingState && focusedChatInstance?.status === "ready" && currentChatId) {
      const instance = chatInstancesRef.current.get(currentChatId);
      if (instance?.sendMessage) {
        void navigate(location.pathname, { replace: true, state: {} });
        const { message, options } = pendingState;
        void instance.sendMessage(message, options);
      }
    }
  }, [location.state, location.pathname, navigate, focusedChatInstance?.status, currentChatId]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      for (const [id, pending] of pendingProgrammaticMessagesRef.current) {
        const instance = chatInstancesRef.current.get(id);
        if (instance?.status !== "ready") continue;
        pendingProgrammaticMessagesRef.current.delete(id);
        void instance.sendMessage(pending.message);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeChatIds, updateKey]);

  const currentMessages = currentChatId
    ? (stableFocusedChatInstance?.messages ?? [])
    : defaultChat.messages;
  const prevMessagesRef = useRef<UIMessage[]>(currentMessages);
  if (!isChatLoading) {
    prevMessagesRef.current = currentMessages;
  }
  const messages = isChatLoading ? prevMessagesRef.current : currentMessages;

  const statusValue = useMemo(
    () => ({
      status: currentChatId ? (stableFocusedChatInstance?.status ?? "ready") : defaultChat.status,
      error: currentChatId ? stableFocusedChatInstance?.error : defaultChat.error,
    }),
    [
      currentChatId,
      stableFocusedChatInstance?.status,
      stableFocusedChatInstance?.error,
      defaultChat.status,
      defaultChat.error,
    ],
  );

  const metadataValue = currentChatId ? loadChatMetadata(currentChatId) : getDefaultChatMetadata();

  const instanceForFunctions = currentChatId ? stableFocusedChatInstance : defaultChat;
  const noopAsync = useCallback(async () => {}, []);
  const noopSetMessages = useCallback<UseChatHelpers<UIMessage>["setMessages"]>(() => {}, []);
  const noopUpdateMcpAppModelContext = useCallback(() => {}, []);
  const {
    addToolOutput = noopAsync,
    addToolApprovalResponse = noopAsync,
    regenerate = noopAsync,
    clearError = () => {},
    resumeStream = noopAsync,
    compact = noopAsync,
    stop = noopAsync,
    setMessages = noopSetMessages,
    sendMessage = noopAsync,
    updateMcpAppModelContext = noopUpdateMcpAppModelContext,
  } = instanceForFunctions ?? {};

  const wasBusyRef = useRef(false);
  useEffect(() => {
    if (statusValue.status === "streaming" || statusValue.status === "submitted") {
      wasBusyRef.current = true;
    }

    if (wasBusyRef.current && (statusValue.status === "ready" || statusValue.status === "error")) {
      wasBusyRef.current = false;

      const lastMessage = messages[messages.length - 1];
      if (lastMessage?.role === "assistant") {
        let hasChanges = false;
        const newParts = lastMessage.parts.map((part) => {
          if (
            (part.type.startsWith("tool-") || part.type === "dynamic-tool") &&
            "state" in part &&
            (part.state === "approval-responded" ||
              part.state === "input-streaming" ||
              part.state === "input-available" ||
              (part.state === "output-available" &&
                (part as { preliminary?: boolean }).preliminary === true))
          ) {
            hasChanges = true;
            return {
              ...part,
              state: "output-error",
              errorText:
                statusValue.status === "error"
                  ? TOOL_INTERRUPTED_BY_ERROR_TEXT
                  : TOOL_CANCELLED_BY_USER_SYMBOL,
            } as UIToolInvocation<UITool>;
          }
          return part;
        });
        const cleanedParts = (newParts as UIMessage["parts"]).filter(
          (part) => !isCompactionPart(part) || part.data.status === "done",
        );
        if (cleanedParts.length !== newParts.length) {
          hasChanges = true;
        }

        if (hasChanges) {
          const updatedMessage: UIMessage = {
            ...lastMessage,
            parts: cleanedParts,
          };

          const newMessages = [...messages.slice(0, -1), updatedMessage];
          if (setMessages) {
            setMessages(newMessages);
          }
        }
      }
    }
  }, [statusValue.status, messages, setMessages]);

  useEffect(() => {
    if (!isMetadataLoaded) return;

    chatInstancesRef.current.forEach((instance, id) => {
      if (!chatIds.includes(id)) {
        const { status, stop } = instance;
        if (status === "streaming" || status === "submitted") {
          logger.verbose(`Stopping stream for deleted chat: ${id}`);
          void stop();
        }
      }
    });

    if (currentChatId && !chatIds.includes(currentChatId)) {
      logger.verbose(`Invalid chat ID detected: ${currentChatId}. Redirecting to /chat`);
      void navigate("/chat", { replace: true });
    }
  }, [currentChatId, chatIds, navigate, isMetadataLoaded]);

  const functionsValue = useMemo(
    () => ({
      sendMessage: isNewChat ? handleNewChatSubmit : sendMessage,
      addToolOutput,
      addToolApprovalResponse,
      regenerate,
      clearError,
      resumeStream,
      compact,
      stop,
      setMessages,
      updateMcpAppModelContext,
      programmaticNewChat,
    }),
    [
      isNewChat,
      handleNewChatSubmit,
      sendMessage,
      addToolOutput,
      addToolApprovalResponse,
      regenerate,
      clearError,
      resumeStream,
      compact,
      stop,
      setMessages,
      updateMcpAppModelContext,
      programmaticNewChat,
    ],
  );

  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const getMessages = useCallback(() => messagesRef.current, []);

  const functionsRef = useRef(functionsValue);
  functionsRef.current = functionsValue;
  const getChatFunctions = useCallback(() => functionsRef.current, []);

  const approvalHandlerValue = useCallback(
    async ({ id, approved, reason }: { id: string; approved: boolean; reason?: string }) => {
      await functionsRef.current.addToolApprovalResponse({ id, approved, reason });
    },
    [],
  );

  return (
    <ModelContext.Provider value={modelContextValue}>
      {Array.from(activeChatIds).map((id) => {
        if (!chatMessagesLoaded.has(id)) return null;
        const chatModel = getModelForChat(id);
        const chatConfig = getConfigForChat(id);
        if (!chatModel) return null;
        const initialMessages = loadedMessagesRef.current.get(id) ?? [];
        return (
          <ChatInstance
            key={`${id}:${reloadVersionsRef.current.get(id) ?? 0}`}
            chatId={id}
            model={chatModel.getLanguageModel()}
            modelId={chatModel.id}
            providerName={chatModel.provider}
            modelConfig={chatConfig}
            contextWindow={chatModel.contextWindow}
            initialMessages={initialMessages}
            onInstanceUpdate={handleInstanceUpdate}
            onStatusChange={handleStatusChange}
          />
        );
      })}
      <ChatGetMessagesContext.Provider value={getMessages}>
        <ChatGetFunctionsContext.Provider value={getChatFunctions}>
          <ChatMessagesContext.Provider value={messages}>
            <ChatStatusContext.Provider value={statusValue}>
              <ChatMetadataContext.Provider value={metadataValue}>
                <ChatLoadingContext.Provider value={isChatLoading}>
                  <ChatFunctionsContext.Provider value={functionsValue}>
                    <ChatApprovalHandlerContext.Provider value={approvalHandlerValue}>
                      {children}
                    </ChatApprovalHandlerContext.Provider>
                  </ChatFunctionsContext.Provider>
                </ChatLoadingContext.Provider>
              </ChatMetadataContext.Provider>
            </ChatStatusContext.Provider>
          </ChatMessagesContext.Provider>
        </ChatGetFunctionsContext.Provider>
      </ChatGetMessagesContext.Provider>
    </ModelContext.Provider>
  );
};
