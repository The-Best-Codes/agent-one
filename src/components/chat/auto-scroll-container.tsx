"use client";
import { defaultRangeExtractor, elementScroll, useVirtualizer } from "@tanstack/react-virtual";
import { ScrollArea as ScrollAreaPrimitive } from "radix-ui";
import {
  forwardRef,
  type Key,
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { cn } from "@/lib/utils";

import { ScrollToBottomButton } from "./scroll-to-bottom-button";

const AT_BOTTOM_THRESHOLD = 10;
const NOT_FOLLOWING_THRESHOLD = -1;
const SHOW_BUTTON_DELAY_MS = 150;

export interface AutoScrollContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
  items?: readonly unknown[];
  renderItem?: (item: unknown, index: number) => ReactNode;
  getItemKey?: (index: number) => Key;
  estimateItemSize?: (index: number) => number;
  overscan?: number;
  keepMountedIndexes?: readonly number[];
  scrollButtonClassName?: string;
  buttonScrollBehavior?: "smooth" | "instant";
  scrollableClassName?: string;
  behavior?: "smooth" | "instant";
  onScrollPositionChange?: (position: ScrollPosition | null) => void;
}

export type ScrollPosition = { index: number; offset: number };

export type AutoScrollHandle = {
  getScrollElement: () => HTMLDivElement | null;
  scrollToBottom: () => void;
  scrollToIndex: (index: number) => void;
  restorePosition: (position: ScrollPosition) => void;
};

const getScrollPosition = (container: HTMLElement): ScrollPosition | null => {
  const { top } = container.getBoundingClientRect();
  for (const item of container.querySelectorAll<HTMLElement>("[data-message-index]")) {
    const rect = item.getBoundingClientRect();
    if (rect.bottom > top) {
      return { index: Number(item.dataset.messageIndex), offset: rect.top - top };
    }
  }
  return null;
};

export const AutoScrollContainer = forwardRef<AutoScrollHandle, AutoScrollContainerProps>(
  (
    {
      children,
      items,
      renderItem,
      getItemKey,
      estimateItemSize = () => 72,
      overscan = 5,
      keepMountedIndexes,
      className,
      scrollableClassName,
      scrollButtonClassName,
      buttonScrollBehavior = "smooth",
      behavior = "instant",
      onScrollPositionChange,
      ...props
    },
    ref,
  ) => {
    const parentRef = useRef<HTMLDivElement>(null);
    const [showButton, setShowButton] = useState(false);
    const [isFollowing, setIsFollowing] = useState(true);
    const isFollowingRef = useRef(true);
    const lastScrollTopRef = useRef(0);
    const lastScrollHeightRef = useRef(0);
    const positionRef = useRef<ScrollPosition | null>(null);
    const restoredPositionRef = useRef<ScrollPosition | null>(null);
    const lastOwnScrollRef = useRef({ scrollTop: 0, scrollHeight: 0, clientHeight: 0 });
    const widthRef = useRef<number | null>(null);
    const showButtonTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isVirtualized = items != null && items.length > 0;

    const recordOwnScroll = useCallback(() => {
      const container = parentRef.current;
      if (!container) return;
      const { scrollTop, scrollHeight, clientHeight } = container;
      lastOwnScrollRef.current = { scrollTop, scrollHeight, clientHeight };
    }, []);

    const virtualizer = useVirtualizer({
      count: isVirtualized ? items.length : 0,
      getScrollElement: () => parentRef.current,
      estimateSize: estimateItemSize,
      getItemKey,
      overscan,
      anchorTo: "end",
      followOnAppend: true,
      scrollEndThreshold: isFollowing ? AT_BOTTOM_THRESHOLD : NOT_FOLLOWING_THRESHOLD,
      directDomUpdates: true,
      scrollToFn: (offset, options, instance) => {
        elementScroll(offset, options, instance);
        recordOwnScroll();
      },
      onChange: () => {
        alignRestoredPosition();
        updateScrollButton();
      },
      // We would like to use "transform" mode; however, it causes problems with the positioning of codeblock headers and full-screen MCP apps.
      directDomUpdatesMode: "position",
      rangeExtractor:
        keepMountedIndexes && keepMountedIndexes.length > 0
          ? (range) => {
              const indexes = defaultRangeExtractor(range);
              const set = new Set(indexes);
              for (const idx of keepMountedIndexes) {
                set.add(idx);
              }
              return Array.from(set).sort((a, b) => a - b);
            }
          : undefined,
    });

    const syncFollowThreshold = useCallback(() => {
      setIsFollowing(isFollowingRef.current);
      virtualizer.options.scrollEndThreshold = isFollowingRef.current
        ? AT_BOTTOM_THRESHOLD
        : NOT_FOLLOWING_THRESHOLD;
    }, [virtualizer]);

    useLayoutEffect(syncFollowThreshold);

    const updateScrollButton = useCallback(() => {
      const container = parentRef.current;
      if (!container) return;

      const { scrollTop, scrollHeight, clientHeight } = container;
      if (scrollHeight - scrollTop - clientHeight <= AT_BOTTOM_THRESHOLD) {
        if (showButtonTimeoutRef.current !== null) {
          clearTimeout(showButtonTimeoutRef.current);
          showButtonTimeoutRef.current = null;
        }
        setShowButton(false);
        return;
      }

      if (showButtonTimeoutRef.current !== null) return;

      showButtonTimeoutRef.current = setTimeout(() => {
        showButtonTimeoutRef.current = null;
        if (!isFollowingRef.current) setShowButton(true);
      }, SHOW_BUTTON_DELAY_MS);
    }, []);

    const handleScroll = useCallback(() => {
      const container = parentRef.current;
      if (!container) return;
      if (widthRef.current !== null && container.clientWidth !== widthRef.current) return;

      const { scrollTop, scrollHeight, clientHeight } = container;
      const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
      const isNearBottom = distanceFromBottom <= AT_BOTTOM_THRESHOLD;
      const lastScrollTop = isVirtualized ? virtualizer.scrollOffset : lastScrollTopRef.current;
      const scrollDelta = scrollTop - (lastScrollTop ?? scrollTop);
      const didContentShrink = scrollHeight < lastScrollHeightRef.current;
      const didContentGrow = scrollHeight > lastScrollHeightRef.current;
      lastScrollTopRef.current = scrollTop;
      lastScrollHeightRef.current = scrollHeight;

      if (restoredPositionRef.current) {
        isFollowingRef.current = false;
      } else if (distanceFromBottom <= 1) {
        isFollowingRef.current = true;
      } else if (scrollDelta > 0) {
        isFollowingRef.current =
          isNearBottom || (isFollowingRef.current && (isVirtualized || didContentGrow));
      } else if (scrollDelta < 0 && !didContentShrink) {
        isFollowingRef.current = false;
      }
      syncFollowThreshold();

      updateScrollButton();
    }, [isVirtualized, virtualizer, syncFollowThreshold, updateScrollButton]);

    const reportScrollPosition = useEffectEvent(() => {
      const container = parentRef.current;
      if (!container || restoredPositionRef.current) return;
      if (isFollowingRef.current) {
        positionRef.current = null;
      } else if (isVirtualized) {
        const item = virtualizer.getVirtualItemForOffset(container.scrollTop);
        positionRef.current = item
          ? { index: item.index, offset: item.start - container.scrollTop }
          : null;
      } else {
        positionRef.current = getScrollPosition(container);
      }
      onScrollPositionChange?.(positionRef.current);
    });

    const alignRestoredPosition = useCallback(() => {
      const container = parentRef.current;
      const position = restoredPositionRef.current;
      if (!container || !position) return;

      const item = container.querySelector<HTMLElement>(`[data-message-index="${position.index}"]`);
      if (item) {
        const rect = item.getBoundingClientRect();
        const offset = rect.top - container.getBoundingClientRect().top;
        const targetOffset = Math.max(position.offset, 1 - rect.height);
        if (Math.abs(offset - targetOffset) > 0.5) {
          container.scrollTop += offset - targetOffset;
        }
      } else if (isVirtualized) {
        const target = virtualizer.getOffsetForIndex(position.index, "start");
        if (target) container.scrollTop = target[0];
      }
      recordOwnScroll();
    }, [isVirtualized, virtualizer, recordOwnScroll]);

    const restorePosition = useCallback(
      (position: ScrollPosition) => {
        virtualizer.cancelScroll();
        restoredPositionRef.current = position;
        positionRef.current = position;
        alignRestoredPosition();
        handleScroll();
      },
      [virtualizer, alignRestoredPosition, handleScroll],
    );

    useLayoutEffect(alignRestoredPosition);

    useEffect(() => {
      const releaseRestoredPosition = () => {
        if (!restoredPositionRef.current) return;
        restoredPositionRef.current = null;
        handleScroll();
      };
      const events = ["wheel", "touchmove", "pointerdown", "keydown"] as const;
      const options = { capture: true, passive: true };
      for (const event of events) window.addEventListener(event, releaseRestoredPosition, options);

      return () => {
        for (const event of events) {
          window.removeEventListener(event, releaseRestoredPosition, options);
        }
      };
    }, [handleScroll]);

    useEffect(() => {
      return () => {
        if (showButtonTimeoutRef.current !== null) {
          clearTimeout(showButtonTimeoutRef.current);
        }
      };
    }, []);

    useLayoutEffect(() => {
      const container = parentRef.current;
      if (!container) return;

      const onScroll = () => {
        const lastOwnScroll = lastOwnScrollRef.current;
        const didScrollExternally =
          container.scrollHeight === lastOwnScroll.scrollHeight &&
          container.clientHeight === lastOwnScroll.clientHeight &&
          Math.abs(container.scrollTop - lastOwnScroll.scrollTop) > 1;
        if (didScrollExternally) {
          restoredPositionRef.current = null;
        }
        handleScroll();
        reportScrollPosition();
      };
      container.addEventListener("scroll", onScroll, { capture: true, passive: true });
      handleScroll();

      return () => {
        container.removeEventListener("scroll", onScroll, { capture: true });
      };
    }, [handleScroll]);

    useLayoutEffect(() => {
      const container = parentRef.current;
      if (!container || isVirtualized) return;

      const observerCallback = () => {
        if (isFollowingRef.current) {
          container.scrollTo({ top: container.scrollHeight, behavior: "instant" });
        }
        handleScroll();
      };

      const imageObserver = new ResizeObserver(observerCallback);
      const observeImages = () => {
        for (const image of container.querySelectorAll("img")) imageObserver.observe(image);
      };
      observeImages();

      const mutationObserver = new MutationObserver(() => {
        observeImages();
        observerCallback();
      });
      mutationObserver.observe(container, {
        childList: true,
        subtree: true,
        characterData: true,
      });
      container.addEventListener("error", observerCallback, true);
      const contentObserver = new ResizeObserver(alignRestoredPosition);
      if (container.firstElementChild) contentObserver.observe(container.firstElementChild);

      return () => {
        container.removeEventListener("error", observerCallback, true);
        imageObserver.disconnect();
        mutationObserver.disconnect();
        contentObserver.disconnect();
      };
    }, [isVirtualized, handleScroll, alignRestoredPosition]);

    useLayoutEffect(() => {
      if (positionRef.current) {
        restorePosition(positionRef.current);
      } else if (isVirtualized) {
        virtualizer.scrollToEnd({ behavior: "instant" });
      } else {
        parentRef.current?.scrollTo({ top: parentRef.current.scrollHeight, behavior: "instant" });
      }
    }, [isVirtualized, virtualizer, restorePosition]);

    const scrollToBottom = useCallback(
      (scrollBehavior: "smooth" | "instant" = behavior) => {
        if (isVirtualized) {
          virtualizer.scrollToEnd({ behavior: scrollBehavior });
        } else {
          parentRef.current?.scrollTo({
            top: parentRef.current.scrollHeight,
            behavior: scrollBehavior,
          });
        }
      },
      [isVirtualized, virtualizer, behavior],
    );

    useLayoutEffect(() => {
      const container = parentRef.current;
      if (!container) return;

      const observer = new ResizeObserver(() => {
        widthRef.current = container.clientWidth;
        if (isFollowingRef.current) scrollToBottom("instant");
        handleScroll();
      });
      observer.observe(container);

      return () => {
        observer.disconnect();
      };
    }, [scrollToBottom, handleScroll]);

    const handleScrollButtonClick = () => {
      restoredPositionRef.current = null;
      if (isVirtualized) {
        virtualizer.scrollToEnd({ behavior: buttonScrollBehavior });
      } else {
        parentRef.current?.scrollTo({
          top: parentRef.current.scrollHeight,
          behavior: buttonScrollBehavior,
        });
      }
    };

    useImperativeHandle(
      ref,
      () => ({
        getScrollElement: () => parentRef.current,
        scrollToBottom: () => {
          setShowButton(false);
          restoredPositionRef.current = null;
          positionRef.current = null;
          isFollowingRef.current = true;
          syncFollowThreshold();
          scrollToBottom();
        },
        restorePosition,
        scrollToIndex: (index) => {
          restoredPositionRef.current = null;
          if (isVirtualized) {
            virtualizer.scrollToIndex(index, { align: "start", behavior: "smooth" });
            return;
          }

          const container = parentRef.current;
          const item = container?.querySelector<HTMLElement>(`[data-message-index="${index}"]`);
          if (!container || !item) return;

          const containerRect = container.getBoundingClientRect();
          const itemRect = item.getBoundingClientRect();
          container.scrollTo({
            top: container.scrollTop + itemRect.top - containerRect.top,
            behavior: "smooth",
          });
        },
      }),
      [isVirtualized, restorePosition, scrollToBottom, syncFollowThreshold, virtualizer],
    );

    const virtualItems = isVirtualized ? virtualizer.getVirtualItems() : [];

    return (
      <div className={cn("@container relative h-full w-full", className)} {...props}>
        <ScrollAreaPrimitive.Viewport
          ref={parentRef}
          disableImplicitContentElement
          className="h-full w-full"
          data-testid="auto-scroll-container-scrollable"
        >
          <ScrollAreaPrimitive.Content
            className={cn("min-h-full flex-col", scrollableClassName)}
            style={{ display: "flex", minWidth: 0 }}
          >
            {isVirtualized ? (
              <div ref={virtualizer.containerRef} style={{ position: "relative", width: "100%" }}>
                {virtualItems.map((virtualItem) => (
                  <div
                    key={virtualItem.key}
                    ref={virtualizer.measureElement}
                    data-index={virtualItem.index}
                    style={{
                      position: "absolute",
                      left: 0,
                      width: "100%",
                    }}
                  >
                    {renderItem!(items![virtualItem.index], virtualItem.index)}
                  </div>
                ))}
              </div>
            ) : null}
            {children}
          </ScrollAreaPrimitive.Content>
        </ScrollAreaPrimitive.Viewport>
        {showButton && (
          <ScrollToBottomButton
            onClick={handleScrollButtonClick}
            className={scrollButtonClassName}
          />
        )}
      </div>
    );
  },
);

AutoScrollContainer.displayName = "AutoScrollContainer";
