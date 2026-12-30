import { useAtomValue, useSetAtom } from "jotai";
import { ScrollArea as ScrollAreaPrimitive } from "radix-ui";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Layout, LayoutChangedMeta } from "react-resizable-panels";
import { useLocation, useParams, useSearchParams } from "react-router";

import { CustomizeAppearanceButton } from "@/components/app/appearance-customizer";
import {
  AutoScrollContainer,
  type AutoScrollHandle,
  type ScrollPosition,
} from "@/components/chat/auto-scroll-container";
import { ChatScrollbar } from "@/components/chat/chat-scrollbar";
import { ChatUsageStatus } from "@/components/chat/chat-usage-status";
import { EmptyChatGreeting } from "@/components/chat/empty-chat-greeting";
import { MessageLoadingIndicator } from "@/components/chat/message-loading-indicator";
import { MessageNavigationRail } from "@/components/chat/message-navigation-rail";
import { MessageParts } from "@/components/chat/messages";
import { MainMessageComposer } from "@/components/composer/main-message-composer";
import { ProjectPicker } from "@/components/composer/project-picker";
import { SidePanel } from "@/components/side-panel/side-panel";
import { SidePanelToggle } from "@/components/side-panel/side-panel-toggle";
import { Sidebar } from "@/components/sidebar";
import { Badge } from "@/components/ui/badge";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Spinner } from "@/components/ui/spinner";
import {
  useAreChatMessagesReady,
  useChatLoading,
  useChatMessages,
  useChatStatus,
} from "@/contexts/chat/chat-hooks";
import { usePersistence } from "@/contexts/persistence/persistence-hooks";
import { SidePanelChatContext } from "@/contexts/side-panel/side-panel-context";
import { useChatSidePanel } from "@/hooks/use-chat-side-panel";
import { useKeyboardShortcut } from "@/hooks/use-keyboard-shortcut";
import { cssImageUrl, getChatBackgroundUrl } from "@/lib/chat-backgrounds";
import { loadChatScrollPosition, saveChatScrollPosition } from "@/lib/chat-scroll-positions";
import { CHAT_LOADING_DELAY_MS } from "@/lib/constants";
import { appearanceAtoms, isCustomizingAppearanceAtom } from "@/lib/jotai/appearance-atoms";
import { clearEditingMessagesAtom, editingMessageIdsAtom } from "@/lib/jotai/message-editing-atoms";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { chatSyncDownloadingIdsAtom } from "@/lib/jotai/sync-atoms";
import { getProject, projectsAtom } from "@/lib/projects";
import { setSidePanelSize, toggleSidePanel } from "@/lib/side-panel";
import { chatSyncManager } from "@/lib/sync/chat-sync-manager";
import { cn } from "@/lib/utils";

const ChatContent = ({ chatId }: { chatId: string | undefined }) => {
  const messages = useChatMessages();
  const { status } = useChatStatus();
  const isChatLoading = useChatLoading();
  const areMessagesReady = useAreChatMessagesReady();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const scrollRef = useRef<AutoScrollHandle | null>(null);
  const [delayPassed, setDelayPassed] = useState(false);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const editingMessageIds = useAtomValue(editingMessageIdsAtom);
  const chatBackground = useAtomValue(appearanceAtoms.CHAT_BACKGROUND);
  const chatVirtualizationMode = useAtomValue(settingAtoms.CHAT_VIRTUALIZATION_MODE);
  const chatVirtualizationThreshold = useAtomValue(settingAtoms.CHAT_VIRTUALIZATION_THRESHOLD);
  const showMessagePreviewRail = useAtomValue(settingAtoms.SHOW_MESSAGE_PREVIEW_RAIL);
  const clearEditingMessages = useSetAtom(clearEditingMessagesAtom);
  const hasProjects = useAtomValue(projectsAtom).length > 0;
  const { loadChatMetadata } = usePersistence();
  const isSyncingChat = useAtomValue(chatSyncDownloadingIdsAtom).has(chatId ?? "");
  const requestedProjectId = searchParams.get("project") ?? undefined;
  const getChatProject = useCallback(
    () => getProject(chatId ? loadChatMetadata(chatId).projectId : requestedProjectId),
    [chatId, loadChatMetadata, requestedProjectId],
  );

  useEffect(() => {
    if (chatId) void chatSyncManager.syncChatOnOpen(chatId);
  }, [chatId]);

  useEffect(() => {
    clearEditingMessages();

    return () => {
      clearEditingMessages();
    };
  }, [chatId, clearEditingMessages]);

  useEffect(() => {
    if (isChatLoading) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      setIsInitialLoad(false);
    });

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [isChatLoading]);

  useEffect(() => {
    if (!isChatLoading) {
      return;
    }
    const timer = setTimeout(() => {
      setDelayPassed(true);
    }, CHAT_LOADING_DELAY_MS);
    return () => {
      clearTimeout(timer);
      setDelayPassed(false);
    };
  }, [isChatLoading]);

  const showSpinner = isChatLoading && (isInitialLoad || delayPassed);

  const openAtSavedPosition = useEffectEvent(() => {
    const saved = chatId ? loadChatScrollPosition(chatId) : null;
    const index = saved ? messages.findIndex((message) => message.id === saved.messageId) : -1;
    if (saved && index >= 0) {
      scrollRef.current?.restorePosition({ index, offset: saved.offset });
    } else {
      scrollRef.current?.scrollToBottom();
    }
  });

  useLayoutEffect(() => {
    if (areMessagesReady) openAtSavedPosition();
  }, [chatId, areMessagesReady]);

  const handleScrollPositionChange = (position: ScrollPosition | null) => {
    if (!chatId || !areMessagesReady) return;
    const message = position && messages[position.index];
    saveChatScrollPosition(
      chatId,
      message ? { messageId: message.id, offset: position.offset } : null,
    );
  };

  const lastMessageId = messages[messages.length - 1]?.id;
  const initialInputValue = searchParams.get("initialMessage") || undefined;
  const shouldVirtualizeMessages =
    chatVirtualizationMode !== "off" && messages.length >= chatVirtualizationThreshold;
  const chatBackgroundUrl = getChatBackgroundUrl(chatBackground);
  const chatBackgroundBlur = chatBackground.blur ?? 0;
  const chatBackgroundDim = chatBackground.dim ?? 0;
  const chatBackgroundTint = chatBackground.tint ?? 0;
  const chatBackgroundX = chatBackground.x ?? 50;
  const chatBackgroundY = chatBackground.y ?? 50;
  const chatBackgroundZoom = chatBackground.zoom ?? 100;
  const chatBackgroundShade = chatBackground.backgroundShade ?? 30;
  const keepMountedIndexes = useMemo(
    () =>
      editingMessageIds
        .map((editingMessageId) => messages.findIndex((message) => message.id === editingMessageId))
        .filter((index) => index >= 0),
    [editingMessageIds, messages],
  );
  const getChatScrollElement = useCallback(() => scrollRef.current?.getScrollElement() ?? null, []);

  return (
    <div
      className="@container/chat relative flex h-full min-w-0 flex-1 flex-col items-center justify-center overflow-hidden"
      data-testid="chat-main"
    >
      {chatBackgroundUrl && (
        <div
          className="absolute inset-0 bg-cover"
          style={{
            backgroundImage: cssImageUrl(chatBackgroundUrl),
            backgroundPosition: `${chatBackgroundX}% ${chatBackgroundY}%`,
            backgroundRepeat: "no-repeat",
            backgroundSize: "cover",
            filter: `blur(${chatBackgroundBlur}px) brightness(${100 - chatBackgroundDim}%) opacity(${100 - chatBackgroundTint}%)`,
            transform: `scale(${chatBackgroundZoom / 100})`,
            transformOrigin: `${chatBackgroundX}% ${chatBackgroundY}%`,
          }}
        />
      )}
      {chatBackgroundUrl && chatId && chatBackgroundShade > 0 && (
        <div
          className="bg-background absolute inset-0"
          style={{ opacity: chatBackgroundShade / 100 }}
        />
      )}
      {chatId && (
        <div className="absolute top-2 right-2 z-30">
          <SidePanelToggle chatId={chatId} />
        </div>
      )}
      <ScrollAreaPrimitive.Root
        type="auto"
        className="relative flex h-full w-full flex-1 flex-col items-center"
      >
        {isChatLoading && showSpinner ? (
          <div className="flex flex-1 items-center justify-center">
            <Spinner size="2xl" />
          </div>
        ) : (
          <div className="relative min-h-0 w-full flex-1 @lg/chat:static">
            <AutoScrollContainer
              ref={scrollRef}
              className="max-h-full min-h-0 pt-2 pr-0 pb-2"
              items={shouldVirtualizeMessages ? messages : undefined}
              renderItem={
                shouldVirtualizeMessages
                  ? (item, index) => {
                      const msg = item as (typeof messages)[number];
                      return (
                        <div
                          data-message-index={index}
                          className={cn(
                            "flex",
                            msg.role === "user"
                              ? "justify-end"
                              : index === messages.length - 1
                                ? "justify-start"
                                : "mb-1 justify-start",
                          )}
                        >
                          <MessageParts message={msg} isLastMessage={msg.id === lastMessageId} />
                        </div>
                      );
                    }
                  : undefined
              }
              getItemKey={shouldVirtualizeMessages ? (index) => messages[index]!.id : undefined}
              keepMountedIndexes={shouldVirtualizeMessages ? keepMountedIndexes : undefined}
              scrollableClassName="mx-auto w-full max-w-3xl pr-2"
              behavior="instant"
              onScrollPositionChange={handleScrollPositionChange}
              buttonScrollBehavior={status === "streaming" ? "instant" : "smooth"}
            >
              {!isChatLoading && messages.length === 0 && !chatId && <EmptyChatGreeting />}
              {!shouldVirtualizeMessages &&
                messages.map((message, index) => (
                  <div
                    key={message.id}
                    data-message-index={index}
                    className={cn(
                      "flex",
                      message.role === "user"
                        ? "justify-end"
                        : index === messages.length - 1
                          ? "justify-start"
                          : "mb-1 justify-start",
                    )}
                  >
                    <MessageParts message={message} isLastMessage={message.id === lastMessageId} />
                  </div>
                ))}
              {messages.length > 0 && <MessageLoadingIndicator mode="inLayout" />}
            </AutoScrollContainer>
            {showMessagePreviewRail && chatId && messages.length > 0 && !isChatLoading ? (
              <MessageNavigationRail
                messages={messages}
                onMessageSelect={(index) => scrollRef.current?.scrollToIndex(index)}
                getScrollElement={getChatScrollElement}
              />
            ) : null}
            <ChatScrollbar />
          </div>
        )}
        {!chatId && (
          <div className="relative w-full @4xl/chat:static">
            <div className="absolute right-2 bottom-2 z-30">
              <CustomizeAppearanceButton />
            </div>
          </div>
        )}
        <div className="w-full max-w-3xl">
          {isSyncingChat && (
            <Badge variant="secondary" className="mb-2">
              <Spinner data-icon="inline-start" />
              Syncing latest version
            </Badge>
          )}
          <MainMessageComposer
            key={chatId || "new-chat"}
            draftKey={chatId || "new-chat"}
            initialValue={initialInputValue}
            initialValueKey={chatId ? undefined : location.key}
            disabled={isChatLoading || isSyncingChat}
            toolbarStart={!chatId && hasProjects ? <ProjectPicker /> : undefined}
            getProject={getChatProject}
            onScrollNeededAction={() => {
              scrollRef.current?.scrollToBottom();
            }}
          />
        </div>
      </ScrollAreaPrimitive.Root>
    </div>
  );
};

const SIDE_PANEL_ID = "side-panel";
const DEFAULT_SIDE_PANEL_SIZE = 45;
const RESIZE_TARGET_SIZE = { coarse: 20, fine: 5 };

const ChatPanels = ({ chatId }: { chatId: string | undefined }) => {
  const panel = useChatSidePanel(chatId ?? "");
  const isPanelOpen = !!chatId && panel.open;

  useKeyboardShortcut("toggleSidePanel", () => {
    if (chatId) toggleSidePanel(chatId);
  });

  const handleLayoutChanged = useCallback(
    (layout: Layout, meta: LayoutChangedMeta) => {
      const size = meta.requestedLayout?.[SIDE_PANEL_ID] ?? layout[SIDE_PANEL_ID];
      if (chatId && meta.isUserInteraction && typeof size === "number") {
        setSidePanelSize(chatId, size);
      }
    },
    [chatId],
  );

  return (
    <SidePanelChatContext.Provider value={chatId ?? null}>
      <ResizablePanelGroup
        className="min-w-0 flex-1"
        onLayoutChanged={handleLayoutChanged}
        resizeTargetMinimumSize={RESIZE_TARGET_SIZE}
      >
        <ResizablePanel id="chat" minSize="320px">
          <ChatContent chatId={chatId} />
        </ResizablePanel>
        {isPanelOpen && <ResizableHandle key={`${chatId}-handle`} />}
        {isPanelOpen && (
          <ResizablePanel
            key={chatId}
            id={SIDE_PANEL_ID}
            defaultSize={`${panel.size ?? DEFAULT_SIDE_PANEL_SIZE}%`}
            minSize="320px"
          >
            <SidePanel chatId={chatId} />
          </ResizablePanel>
        )}
      </ResizablePanelGroup>
    </SidePanelChatContext.Provider>
  );
};

const ChatInterface = ({ chatId }: { chatId: string | undefined }) => {
  const isCustomizing = useAtomValue(isCustomizingAppearanceAtom);

  return (
    <main
      className={cn("flex h-svh transition-[padding] duration-200", isCustomizing && "lg:pr-80")}
      role="main"
      data-testid="main"
    >
      <Sidebar />
      {chatId && <ChatUsageStatus />}
      <ChatPanels chatId={chatId} />
    </main>
  );
};

function ChatRoute() {
  const { id } = useParams<{ id: string }>();
  return <ChatInterface chatId={id} />;
}

export default ChatRoute;
