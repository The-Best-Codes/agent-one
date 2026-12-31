import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { restrictToFirstScrollableAncestor, restrictToHorizontalAxis } from "@dnd-kit/modifiers";
import { horizontalListSortingStrategy, SortableContext, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  IconArrowBackUp,
  IconArrowBarToRight,
  IconCopy,
  IconCopyPlus,
  IconCopyX,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconDevices,
  IconDots,
  IconDownload,
  IconLayoutList,
  IconRefresh,
  IconShield,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { downloadDir } from "@tauri-apps/api/path";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { openPath } from "@tauri-apps/plugin-opener";
import { useAtomValue, useSetAtom } from "jotai";
import { type RefObject, useEffect, useRef, useState } from "react";
import { useIsResizing } from "react-resizable-panels";
import { toast } from "sonner";

import { FilePreview } from "@/components/chat/file-preview";
import { ShortcutKbd } from "@/components/common/shortcut-kbd";
import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useChatSidePanel } from "@/hooks/use-chat-side-panel";
import { browserTabHistory, isWebUrl } from "@/lib/browser";
import { getLogger } from "@/lib/logger";
import {
  activateSidePanelTab,
  adBlockEnabledAtom,
  closeOtherSidePanelTabs,
  closeSidePanelTab,
  closeSidePanelTabsToRight,
  getSidePanelTabTitle,
  duplicateSidePanelTab,
  hasBrowserWebview,
  hasClosedSidePanelTabs,
  moveSidePanelTab,
  type BrowserSiteMode,
  browserSiteModeAtom,
  MOBILE_VIEWPORT_MAX_WIDTH,
  reopenClosedSidePanelTab,
  setAdBlockEnabled,
  setBrowserMobileMode,
  setBrowserSiteMode,
  setSidePanelOpen,
  showSidePanelOverview,
  sidePanelWidthAtom,
  type SidePanelTab,
  snoozedBrowserTabsAtom,
  isBrowserTab,
} from "@/lib/side-panel";
import { cn } from "@/lib/utils";

import { BrowserTabView } from "./browser-tab-view";
import { ClearBrowsingDataDialog } from "./clear-browsing-data-dialog";
import { CommandTabView } from "./command-tab-view";
import { NewTabButton } from "./new-tab-button";
import { OverviewTabView } from "./overview-tab-view";
import { SidePanelTabIcon } from "./side-panel-tab-icon";
import { SubagentTabView } from "./subagent-tab-view";
import { TerminalTabView } from "./terminal-tab-view";

const logger = getLogger(import.meta.url);

function copyTabLink(tab: SidePanelTab) {
  writeText(tab.url).catch((error: unknown) => logger.error("Failed to copy link:", error));
}

function reloadTab(tab: SidePanelTab) {
  if (!hasBrowserWebview(tab.id)) return;
  browserTabHistory(tab.id, "reload").catch((error: unknown) =>
    logger.error("Failed to reload browser tab:", error),
  );
}

function toggleAdBlock(enabled: boolean) {
  setAdBlockEnabled(enabled).catch((error: unknown) => {
    logger.error("Failed to change ad blocking:", error);
    toast.error(enabled ? "Couldn't turn on ad blocking" : "Couldn't turn off ad blocking", {
      id: "browser-ad-block-error",
      description: error instanceof Error ? error.message : undefined,
    });
  });
}

async function showDownloads() {
  try {
    await openPath(await downloadDir());
  } catch (error) {
    logger.error("Failed to open downloads folder:", error);
    toast.error("Couldn't open your downloads folder", { id: "browser-downloads-folder-error" });
  }
}

function SidePanelTabButton({
  chatId,
  tab,
  isActive,
  isLast,
  isOnly,
}: {
  chatId: string;
  tab: SidePanelTab;
  isActive: boolean;
  isLast: boolean;
  isOnly: boolean;
}) {
  const title = getSidePanelTabTitle(tab);
  const isSnoozed = useAtomValue(snoozedBrowserTabsAtom).has(tab.id);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: tab.id,
  });
  const isWeb = isWebUrl(tab.url);

  const activate = () => activateSidePanelTab(chatId, tab.id);

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          ref={setNodeRef}
          {...attributes}
          {...listeners}
          role="tab"
          aria-selected={isActive}
          tabIndex={isActive ? 0 : -1}
          title={isSnoozed ? `${title}\nSnoozed to save memory` : title}
          data-tab-id={tab.id}
          data-snoozed={isSnoozed || undefined}
          data-agentone-browser-snapshot-trigger
          style={{ transform: CSS.Translate.toString(transform), transition }}
          onClick={activate}
          onAuxClick={(event) => {
            if (event.button === 1) closeSidePanelTab(chatId, tab.id);
          }}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            activate();
          }}
          className={cn(
            "group/tab text-muted-foreground hover:bg-accent/50 hover:text-foreground focus-visible:ring-ring/50 relative flex h-7 max-w-48 min-w-24 flex-1 cursor-default items-center gap-1.5 rounded-md pr-0.5 pl-2 text-xs outline-none select-none focus-visible:ring-[3px]",
            isActive && "bg-accent text-foreground hover:bg-accent",
            isDragging && "z-10 shadow-sm",
          )}
        >
          <span className={cn("flex shrink-0", isSnoozed && "opacity-50 grayscale")}>
            <SidePanelTabIcon tab={tab} isSnoozed={isSnoozed} />
          </span>
          <span className="min-w-0 flex-1 truncate">{title}</span>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Close tab"
            title="Close tab"
            className={cn(!isActive && "hidden group-hover/tab:inline-flex -ml-1")}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              closeSidePanelTab(chatId, tab.id);
            }}
          >
            <IconX />
          </Button>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-48">
        {isBrowserTab(tab) && (
          <>
            <ContextMenuGroup>
              <ContextMenuItem disabled={!isWeb} onSelect={() => reloadTab(tab)}>
                <IconRefresh />
                Reload
              </ContextMenuItem>
              <ContextMenuItem onSelect={() => duplicateSidePanelTab(chatId, tab.id)}>
                <IconCopyPlus />
                Duplicate
              </ContextMenuItem>
              <ContextMenuItem disabled={!isWeb} onSelect={() => copyTabLink(tab)}>
                <IconCopy />
                Copy link
              </ContextMenuItem>
            </ContextMenuGroup>
            <ContextMenuSeparator />
          </>
        )}
        <ContextMenuGroup>
          <ContextMenuItem variant="destructive" onSelect={() => closeSidePanelTab(chatId, tab.id)}>
            <IconX />
            Close tab
          </ContextMenuItem>
          <ContextMenuItem
            variant="destructive"
            disabled={isOnly}
            onSelect={() => closeOtherSidePanelTabs(chatId, tab.id)}
          >
            <IconCopyX />
            Close other tabs
          </ContextMenuItem>
          <ContextMenuItem
            variant="destructive"
            disabled={isLast}
            onSelect={() => closeSidePanelTabsToRight(chatId, tab.id)}
          >
            <IconArrowBarToRight />
            Close tabs to the right
          </ContextMenuItem>
        </ContextMenuGroup>
      </ContextMenuContent>
    </ContextMenu>
  );
}

function OverviewTabButton({
  chatId,
  isActive,
  isOnly,
}: {
  chatId: string;
  isActive: boolean;
  isOnly: boolean;
}) {
  return (
    <div role="presentation" className="relative flex shrink-0">
      <button
        type="button"
        role="tab"
        aria-selected={isActive}
        aria-label="Overview"
        title="Overview"
        onClick={() => showSidePanelOverview(chatId)}
        className={cn(
          "text-muted-foreground hover:bg-accent/50 hover:text-foreground focus-visible:ring-ring/50 flex h-7 shrink-0 cursor-default items-center gap-1.5 rounded-md px-2 text-xs outline-none select-none focus-visible:ring-[3px]",
          isActive && "bg-accent text-foreground hover:bg-accent",
          isOnly && "pr-7",
        )}
      >
        <IconLayoutList className="size-3 shrink-0" />
        <span className={cn(!isOnly && "hidden @md/side-panel-header:inline")}>Overview</span>
      </button>
      {isOnly && (
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Close side panel"
          title="Close side panel"
          className="absolute top-0.5 right-0.5"
          onClick={() => setSidePanelOpen(chatId, false)}
        >
          <IconX />
        </Button>
      )}
    </div>
  );
}

function useMobileViewport(chatId: string, panelRef: RefObject<HTMLDivElement | null>) {
  const siteMode = useAtomValue(browserSiteModeAtom);
  const isResizing = useIsResizing();
  const [isNarrow, setIsNarrow] = useState<boolean | null>(null);
  const setPanelWidth = useSetAtom(sidePanelWidthAtom);

  useEffect(() => {
    const element = panelRef.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      const width = Math.round(element.getBoundingClientRect().width);
      setIsNarrow(width < MOBILE_VIEWPORT_MAX_WIDTH);
      setPanelWidth(width);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      setPanelWidth(0);
    };
  }, [panelRef, setPanelWidth]);

  useEffect(() => {
    const isMobile = siteMode === "auto" ? isNarrow : siteMode === "mobile";
    if (isResizing || isMobile === null) return;
    setBrowserMobileMode(chatId, isMobile);
  }, [chatId, siteMode, isNarrow, isResizing]);
}

export function SidePanel({ chatId }: { chatId: string }) {
  const panel = useChatSidePanel(chatId);
  const panelRef = useRef<HTMLDivElement>(null);
  const siteMode = useAtomValue(browserSiteModeAtom);
  const adBlockEnabled = useAtomValue(adBlockEnabledAtom);
  useMobileViewport(chatId, panelRef);
  const [isClearDataOpen, setIsClearDataOpen] = useState(false);
  const tabListRef = useRef<HTMLDivElement>(null);
  const activeTab = panel.tabs.find((tab) => tab.id === panel.activeTabId);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  useEffect(() => {
    tabListRef.current
      ?.querySelector(`[data-tab-id="${panel.activeTabId}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  }, [panel.activeTabId, panel.tabs.length]);

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const index = panel.tabs.findIndex((tab) => tab.id === over.id);
    if (index >= 0) moveSidePanelTab(chatId, String(active.id), index);
  };

  return (
    <div
      ref={panelRef}
      className="bg-background flex h-full min-w-0 flex-col"
      data-testid="side-panel"
    >
      <div className="@container/side-panel-header flex items-center gap-1 border-b p-1">
        <div role="tablist" aria-label="Side panel tabs" className="flex min-w-0 flex-1 gap-1">
          <OverviewTabButton
            chatId={chatId}
            isActive={!activeTab}
            isOnly={panel.tabs.length === 0}
          />
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToHorizontalAxis, restrictToFirstScrollableAncestor]}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={panel.tabs} strategy={horizontalListSortingStrategy}>
              <div
                ref={tabListRef}
                role="presentation"
                className="scroll-fade-x no-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto"
                onWheel={(event) => {
                  if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
                    event.currentTarget.scrollLeft += event.deltaY;
                  }
                }}
              >
                {panel.tabs.map((tab, index) => (
                  <SidePanelTabButton
                    key={tab.id}
                    chatId={chatId}
                    tab={tab}
                    isActive={tab.id === panel.activeTabId}
                    isLast={index === panel.tabs.length - 1}
                    isOnly={panel.tabs.length === 1}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>
        <NewTabButton chatId={chatId} />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Side panel options"
              data-agentone-browser-snapshot-trigger
            >
              <IconDots />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuGroup>
              <DropdownMenuItem
                disabled={!hasClosedSidePanelTabs(chatId)}
                onSelect={() => reopenClosedSidePanelTab(chatId)}
              >
                <IconArrowBackUp />
                Reopen closed tab
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!activeTab || !isBrowserTab(activeTab)}
                onSelect={() => activeTab && duplicateSidePanelTab(chatId, activeTab.id)}
              >
                <IconCopyPlus />
                Duplicate tab
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!isWebUrl(activeTab?.url)}
                onSelect={() => activeTab && copyTabLink(activeTab)}
              >
                <IconCopy />
                Copy link
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <IconDevices />
                  Site version
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={siteMode}
                    onValueChange={(mode) => setBrowserSiteMode(chatId, mode as BrowserSiteMode)}
                  >
                    <DropdownMenuRadioItem value="auto">
                      <IconDevices />
                      Mobile when narrow
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="mobile">
                      <IconDeviceMobile />
                      Always mobile
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="desktop">
                      <IconDeviceDesktop />
                      Always desktop
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuCheckboxItem
                checked={adBlockEnabled}
                onCheckedChange={(checked) => toggleAdBlock(checked === true)}
              >
                <IconShield />
                Block ads and trackers
              </DropdownMenuCheckboxItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onSelect={() => void showDownloads()}>
                <IconDownload />
                Show downloads
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                variant="destructive"
                disabled={!activeTab || panel.tabs.length < 2}
                onSelect={() => activeTab && closeOtherSidePanelTabs(chatId, activeTab.id)}
              >
                <IconCopyX />
                Close other tabs
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={() => setIsClearDataOpen(true)}>
                <IconTrash />
                Clear browsing data…
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <AdaptiveTooltip>
          <AdaptiveTooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Close side panel"
              onClick={() => setSidePanelOpen(chatId, false)}
            >
              <IconX />
            </Button>
          </AdaptiveTooltipTrigger>
          <AdaptiveTooltipContent side="left">
            Close side panel
            <ShortcutKbd id="toggleSidePanel" />
          </AdaptiveTooltipContent>
        </AdaptiveTooltip>
      </div>
      {activeTab?.subagentCallId ? (
        <SubagentTabView key={activeTab.id} callId={activeTab.subagentCallId} />
      ) : activeTab?.commandCallId ? (
        <CommandTabView key={activeTab.id} callId={activeTab.commandCallId} />
      ) : activeTab?.isTerminal ? (
        <TerminalTabView key={activeTab.id} chatId={chatId} tabId={activeTab.id} />
      ) : activeTab?.filePath ? null : activeTab ? (
        <BrowserTabView key={activeTab.id} tab={activeTab} />
      ) : (
        <OverviewTabView chatId={chatId} tabs={panel.tabs} />
      )}
      {panel.tabs.map(
        (tab) =>
          tab.filePath && (
            <div
              key={tab.id}
              className={cn("min-h-0 flex-1", tab === activeTab ? "flex" : "hidden")}
            >
              <FilePreview path={tab.filePath} isVisible={tab === activeTab} />
            </div>
          ),
      )}
      <ClearBrowsingDataDialog open={isClearDataOpen} onOpenChange={setIsClearDataOpen} />
    </div>
  );
}
