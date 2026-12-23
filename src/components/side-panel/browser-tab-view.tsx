import {
  IconAlertTriangle,
  IconArrowLeft,
  IconArrowRight,
  IconExternalLink,
  IconRefresh,
  IconShieldX,
  IconWifiOff,
  IconWorld,
  IconWorldOff,
  IconX,
} from "@tabler/icons-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useAtomValue } from "jotai";
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useIsResizing } from "react-resizable-panels";
import { toast } from "sonner";

import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import {
  BLANK_PAGE_URL,
  type BrowserHistoryAction,
  type BrowserLoadError,
  type BrowserLoadErrorKind,
  browserTabHistory,
  type BrowserTabBounds,
  displayUrl,
  isOpenableUrl,
  isWebUrl,
  navigateBrowserTab,
  normalizeBrowserUrl,
  revealBrowserTab,
  setBrowserTabBounds,
  setBrowserTabVisible,
  captureBrowserTab,
  UNSUPPORTED_URL_MESSAGE,
} from "@/lib/browser";
import { getLogger } from "@/lib/logger";
import {
  type BrowserTabSnapshot,
  type SidePanelTab,
  browserTabStatesAtom,
  ensureBrowserWebview,
  getBrowserTabSnapshot,
  hasBrowserWebview,
  liveBrowserTabCountAtom,
  MAX_LIVE_BROWSER_TABS,
  setBrowserTabMounted,
  setBrowserTabSnapshot,
  setBrowserTabUrl,
} from "@/lib/side-panel";

import { SiteInfoPopover } from "./site-info-popover";

const logger = getLogger(import.meta.url);

const OVERLAY_SELECTOR = [
  "[data-radix-popper-content-wrapper]",
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[data-slot$="-overlay"]',
].join(", ");

function intersects(a: DOMRect, b: DOMRect) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function useOverlayOcclusion(hostRef: RefObject<HTMLDivElement | null>) {
  const [occluded, setOccluded] = useState(false);

  useEffect(() => {
    const root = document.getElementById("root");
    let frame = 0;

    const check = () => {
      frame = 0;
      const host = hostRef.current;
      if (!host) return;
      const hostRect = host.getBoundingClientRect();
      const hit = Array.from(document.querySelectorAll(OVERLAY_SELECTOR)).some((element) => {
        if (root?.contains(element) || element.querySelector('[data-slot="tooltip-content"]')) {
          return false;
        }
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && intersects(rect, hostRect);
      });
      setOccluded(hit);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };

    const observer = new MutationObserver((records) => {
      if (records.some((record) => !root?.contains(record.target))) schedule();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-state", "style"],
    });
    schedule();

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [hostRef]);

  return occluded;
}

async function loadSnapshot(src: string, width: number, height: number) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d");
  let background = "transparent";
  if (context) {
    context.drawImage(image, image.naturalWidth - 1, image.naturalHeight - 1, 1, 1, 0, 0, 1, 1);
    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
    background = `rgb(${red} ${green} ${blue})`;
  }
  return { src, width, height, background, capturedAt: Date.now() } satisfies BrowserTabSnapshot;
}

async function captureSnapshot(tabId: string, bounds: BrowserTabBounds | null) {
  if (!bounds || !hasBrowserWebview(tabId)) return null;
  const image = await captureBrowserTab(tabId).catch((e: unknown) => {
    logger.error("Failed to snapshot browser tab:", e);
    return null;
  });
  if (!image) return null;
  const snapshot = await loadSnapshot(image, bounds.width, bounds.height).catch(() => null);
  if (snapshot) setBrowserTabSnapshot(tabId, snapshot);
  return snapshot;
}

const SNAPSHOT_FRESH_MS = 1500;

function isFreshSnapshot(snapshot: BrowserTabSnapshot | null, bounds: BrowserTabBounds) {
  return (
    !!snapshot &&
    Date.now() - snapshot.capturedAt < SNAPSHOT_FRESH_MS &&
    snapshot.width === bounds.width &&
    snapshot.height === bounds.height
  );
}

function nextPaint() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

const viewQueues = new Map<string, Promise<void>>();

function enqueueViewTask(tabId: string, task: () => Promise<void>) {
  const queue = (viewQueues.get(tabId) ?? Promise.resolve())
    .then(task)
    .catch((e: unknown) => logger.error("Failed to update browser tab:", e))
    .finally(() => {
      if (viewQueues.get(tabId) === queue) viewQueues.delete(tabId);
    });
  viewQueues.set(tabId, queue);
}

function useNativeBrowserView(
  tab: SidePanelTab,
  hostRef: RefObject<HTMLDivElement | null>,
  hidden: boolean,
) {
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState(() => getBrowserTabSnapshot(tab.id));
  const hiddenRef = useRef(hidden);
  const syncRef = useRef<(() => void) | null>(null);
  const retryRef = useRef<(() => void) | null>(null);
  const isBlank = tab.url === BLANK_PAGE_URL;
  const createWebview = useEffectEvent((bounds: BrowserTabBounds) =>
    ensureBrowserWebview(tab, bounds, false),
  );

  useLayoutEffect(() => {
    hiddenRef.current = hidden;
    syncRef.current?.();
  }, [hidden]);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || isBlank) return;
    setBrowserTabMounted(tab.id, true);

    let disposed = false;
    let created = false;
    let failed = false;
    let frame = 0;
    let lastBounds = "";
    let visible = false;
    let shown = false;
    let applied: BrowserTabBounds | null = null;
    let pending: Promise<BrowserTabSnapshot | null> | null = null;

    const capture = (bounds: BrowserTabBounds | null) => {
      const cached = getBrowserTabSnapshot(tab.id);
      if (bounds && isFreshSnapshot(cached, bounds)) return Promise.resolve(cached);
      pending ??= captureSnapshot(tab.id, bounds).finally(() => {
        pending = null;
      });
      return pending;
    };

    const enqueue = (task: () => Promise<void>) => enqueueViewTask(tab.id, task);

    const hide = (bounds: BrowserTabBounds | null) =>
      enqueue(async () => {
        if (!shown) return;
        const next = await capture(bounds);
        if (next && !disposed) {
          setSnapshot(next);
          await nextPaint();
        }
        if (visible && !disposed) return;
        await setBrowserTabVisible(tab.id, false);
        shown = false;
      });

    const reveal = (bounds: BrowserTabBounds) =>
      enqueue(async () => {
        if (!visible || disposed) return;
        await revealBrowserTab(tab.id, bounds);
        shown = true;
        if (visible && !disposed) setSnapshot(null);
      });

    const move = (bounds: BrowserTabBounds) => enqueue(() => setBrowserTabBounds(tab.id, bounds));

    const measure = (): BrowserTabBounds => {
      const rect = host.getBoundingClientRect();
      return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
    };

    const sync = () => {
      frame = 0;
      if (disposed || !created) return;
      const bounds = measure();
      const key = `${bounds.x},${bounds.y},${bounds.width},${bounds.height}`;
      const shouldShow = !hiddenRef.current && bounds.width > 0 && bounds.height > 0;
      if (!shouldShow) {
        if (visible) {
          visible = false;
          hide(applied);
        }
        return;
      }
      if (key === lastBounds && visible) return;
      lastBounds = key;
      applied = bounds;
      if (visible) {
        move(bounds);
        return;
      }
      visible = true;
      reveal(bounds);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(sync);
    };
    syncRef.current = sync;

    const create = () => {
      failed = false;
      createWebview(measure())
        .then(() => {
          if (disposed) return;
          created = true;
          setError(null);
          schedule();
        })
        .catch((e: unknown) => {
          if (disposed) return;
          failed = true;
          setError(e instanceof Error ? e.message : String(e));
        });
    };
    create();
    retryRef.current = () => {
      if (failed) create();
    };

    const prepare = (event: PointerEvent) => {
      if (!shown || !visible || disposed || !applied) return;
      if (!(event.target instanceof Element)) return;
      if (!event.target.closest("[data-agentone-browser-snapshot-trigger]")) return;
      void capture(applied);
    };

    const observer = new ResizeObserver(schedule);
    observer.observe(host);
    window.addEventListener("resize", schedule);
    document.addEventListener("pointerover", prepare);

    return () => {
      disposed = true;
      visible = false;
      syncRef.current = null;
      retryRef.current = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      document.removeEventListener("pointerover", prepare);
      setBrowserTabMounted(tab.id, false);
      if (created) {
        const bounds = applied;
        enqueue(async () => {
          if (!shown) return;
          await setBrowserTabVisible(tab.id, false);
          shown = false;
          void capture(bounds);
        });
      }
    };
  }, [tab.id, isBlank, hostRef]);

  useLayoutEffect(() => {
    retryRef.current?.();
  }, [tab.url]);

  return { error, snapshot };
}

const LOAD_ERROR_COPY: Record<
  BrowserLoadErrorKind,
  { icon: ReactNode; title: string; description: string }
> = {
  offline: {
    icon: <IconWifiOff />,
    title: "You're offline",
    description: "Check your internet connection, then try again.",
  },
  dns: {
    icon: <IconWorldOff />,
    title: "Can't find this site",
    description: "Check the address for typos. If it's right, the site may be down.",
  },
  connection: {
    icon: <IconWorldOff />,
    title: "Can't connect to this site",
    description: "The site didn't respond. It may be down, or your network may be blocking it.",
  },
  timeout: {
    icon: <IconWorldOff />,
    title: "This site took too long to respond",
    description: "The site may be busy or down. Try again in a moment.",
  },
  certificate: {
    icon: <IconShieldX />,
    title: "This connection isn't secure",
    description:
      "The site's security certificate couldn't be verified, so the page wasn't loaded to keep your information safe.",
  },
  other: {
    icon: <IconWorldOff />,
    title: "Couldn't load this page",
    description: "Something went wrong while loading this page.",
  },
};

function LoadErrorScreen({ tab, loadError }: { tab: SidePanelTab; loadError: BrowserLoadError }) {
  const copy = LOAD_ERROR_COPY[loadError.kind] ?? LOAD_ERROR_COPY.other;
  const url = loadError.url ?? tab.url;

  const retry = () => {
    navigateBrowserTab(tab.id, url).catch((e: unknown) =>
      logger.error("Failed to reload browser tab:", e),
    );
  };

  return (
    <Empty className="h-full">
      <EmptyHeader>
        <EmptyMedia variant="icon">{copy.icon}</EmptyMedia>
        <EmptyTitle>{copy.title}</EmptyTitle>
        <EmptyDescription className="break-all">{displayUrl(url)}</EmptyDescription>
        <EmptyDescription>{copy.description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={retry}>
          <IconRefresh />
          Try again
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function ToolbarButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <AdaptiveTooltip>
      <AdaptiveTooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
        >
          {children}
        </Button>
      </AdaptiveTooltipTrigger>
      <AdaptiveTooltipContent side="top">{label}</AdaptiveTooltipContent>
    </AdaptiveTooltip>
  );
}

function AddressBar({ tab, isLoading }: { tab: SidePanelTab; isLoading: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isBlank = tab.url === BLANK_PAGE_URL;

  useEffect(() => {
    if (isBlank) inputRef.current?.focus();
  }, [isBlank, tab.id]);

  useEffect(() => {
    const onWindowBlur = () => inputRef.current?.blur();
    window.addEventListener("blur", onWindowBlur);
    return () => window.removeEventListener("blur", onWindowBlur);
  }, []);

  const submit = () => {
    if (draft === null) return;
    const url = normalizeBrowserUrl(draft);
    setDraft(null);
    inputRef.current?.blur();
    if (url === BLANK_PAGE_URL || url === tab.url) return;
    if (!isOpenableUrl(url)) {
      toast.error(UNSUPPORTED_URL_MESSAGE, { id: "browser-unsupported-url" });
      return;
    }
    if (hasBrowserWebview(tab.id)) {
      navigateBrowserTab(tab.id, url).catch((e: unknown) =>
        logger.error("Failed to navigate browser tab:", e),
      );
      return;
    }
    setBrowserTabUrl(tab.id, url);
  };

  return (
    <InputGroup className="min-w-0 flex-1 has-[>[data-align=inline-start]]:[&>input]:pl-0">
      <InputGroupAddon>
        <SiteInfoPopover url={tab.url} disabled={isBlank || isLoading} />
      </InputGroupAddon>
      <InputGroupInput
        ref={inputRef}
        value={draft ?? displayUrl(tab.url)}
        placeholder="Search or enter a web address"
        aria-label="Address"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        onMouseDown={(event) => {
          const input = event.currentTarget;
          if (document.activeElement === input) return;
          event.preventDefault();
          input.focus();
          input.select();
        }}
        onFocus={(event) => {
          setDraft(displayUrl(tab.url));
          event.currentTarget.select();
        }}
        onBlur={() => setDraft(null)}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") submit();
          if (event.key === "Escape") {
            setDraft(null);
            event.currentTarget.blur();
          }
        }}
      />
    </InputGroup>
  );
}

export function BrowserTabView({ tab }: { tab: SidePanelTab }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const state = useAtomValue(browserTabStatesAtom)[tab.id];
  const isBlank = tab.url === BLANK_PAGE_URL;
  const isLoading = state?.loading === true && !isBlank;
  const loadError = isBlank ? null : (state?.loadError ?? null);
  const atTabLimit = useAtomValue(liveBrowserTabCountAtom) >= MAX_LIVE_BROWSER_TABS;
  const isResizing = useIsResizing();
  const isOccluded = useOverlayOcclusion(hostRef);
  const { error, snapshot } = useNativeBrowserView(
    tab,
    hostRef,
    isResizing || isOccluded || loadError !== null,
  );

  const runHistory = (action: BrowserHistoryAction) => {
    browserTabHistory(tab.id, action).catch((e: unknown) =>
      logger.error(`Failed to ${action} browser tab:`, e),
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-1 border-b p-1">
        <ToolbarButton
          label="Back"
          onClick={() => runHistory("back")}
          disabled={isBlank || !state?.canGoBack}
        >
          <IconArrowLeft />
        </ToolbarButton>
        <ToolbarButton
          label="Forward"
          onClick={() => runHistory("forward")}
          disabled={isBlank || !state?.canGoForward}
        >
          <IconArrowRight />
        </ToolbarButton>
        {isLoading ? (
          <ToolbarButton label="Stop loading" onClick={() => runHistory("stop")}>
            <IconX />
          </ToolbarButton>
        ) : (
          <ToolbarButton label="Reload" onClick={() => runHistory("reload")} disabled={isBlank}>
            <IconRefresh />
          </ToolbarButton>
        )}
        <AddressBar tab={tab} isLoading={isLoading} />
        <ToolbarButton
          label="Open in your browser"
          onClick={() => void openUrl(tab.url)}
          disabled={!isWebUrl(tab.url)}
        >
          <IconExternalLink />
        </ToolbarButton>
      </div>
      <div ref={hostRef} className="relative min-h-0 flex-1">
        {isBlank ? (
          <Empty className="h-full">
            {atTabLimit ? (
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <IconAlertTriangle />
                </EmptyMedia>
                <EmptyTitle>{MAX_LIVE_BROWSER_TABS} or more pages are already loaded</EmptyTitle>
                <EmptyDescription>
                  To save memory, opening another page may snooze a tab you aren't looking at. This
                  includes tabs in other chats. Snoozed tabs reload when you open them.
                </EmptyDescription>
              </EmptyHeader>
            ) : (
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <IconWorld />
                </EmptyMedia>
                <EmptyTitle>New tab</EmptyTitle>
                <EmptyDescription>
                  Search or enter a web address above. Sites you sign in to stay signed in.
                </EmptyDescription>
              </EmptyHeader>
            )}
          </Empty>
        ) : error ? (
          <Empty className="h-full">
            <EmptyHeader>
              <EmptyTitle>Couldn't open this page</EmptyTitle>
              <EmptyDescription>{error}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : loadError ? (
          <LoadErrorScreen tab={tab} loadError={loadError} />
        ) : (
          <div
            className="relative flex h-full items-center justify-center overflow-hidden"
            style={snapshot ? { backgroundColor: snapshot.background } : undefined}
          >
            {snapshot ? (
              <img
                src={snapshot.src}
                alt=""
                className="absolute top-0 left-0 max-w-none"
                style={{ width: snapshot.width, height: snapshot.height }}
              />
            ) : isLoading ? (
              <Spinner size="2xl" />
            ) : (
              <IconWorld className="text-muted-foreground size-8" />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
