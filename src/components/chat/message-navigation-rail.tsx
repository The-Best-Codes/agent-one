import type { UIMessage } from "ai";
import { useAtomValue } from "jotai";
import { useEffect, useRef, useState } from "react";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getLastTextPart, truncateMessagePreview } from "@/lib/ai/message-preview";
import { sidebarCollapsedAtom } from "@/lib/jotai/device-atoms";
import { cn } from "@/lib/utils";

const TICK_HEIGHT_PX = 10;

type PreviewEntry = {
  message: UIMessage;
  index: number;
  response?: UIMessage;
};

export function MessageNavigationRail({
  messages,
  onMessageSelect,
  getScrollElement,
}: {
  messages: UIMessage[];
  onMessageSelect: (index: number) => void;
  getScrollElement: () => HTMLElement | null;
}) {
  const entries: PreviewEntry[] = [];
  for (let index = 0; index < messages.length; index++) {
    const message = messages[index];
    if (message.role === "user" && messages[index + 1]?.role === "assistant") {
      entries.push({ message, index, response: messages[index + 1] });
      index++;
    } else {
      entries.push({ message, index });
    }
  }
  const isSidebarCollapsed = useAtomValue(sidebarCollapsedAtom);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [visibleIndexes, setVisibleIndexes] = useState<Set<number>>(new Set());
  const [previewTop, setPreviewTop] = useState(0);
  const navRef = useRef<HTMLElement>(null);
  const displayedIndex = hoveredIndex ?? focusedIndex;
  const displayedEntry = displayedIndex == null ? undefined : entries[displayedIndex];
  const isActive = (entry: PreviewEntry) =>
    visibleIndexes.has(entry.index) || (!!entry.response && visibleIndexes.has(entry.index + 1));
  const activeIndex = entries.findIndex(isActive);
  const isHovering = hoveredIndex != null;

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || activeIndex === -1 || isHovering) return;
    nav.scrollTo({
      top: (activeIndex + 0.5) * TICK_HEIGHT_PX - nav.clientHeight / 2,
      behavior: "smooth",
    });
  }, [activeIndex, isHovering]);

  const placePreview = (tick: HTMLElement) =>
    setPreviewTop(tick.offsetTop + TICK_HEIGHT_PX / 2 - (navRef.current?.scrollTop ?? 0));

  useEffect(() => {
    const root = getScrollElement();
    if (!root) return;

    const observedElements = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        setVisibleIndexes((current) => {
          const next = new Set(current);
          for (const entry of entries) {
            const index = Number((entry.target as HTMLElement).dataset.messageIndex);
            if (entry.isIntersecting) next.add(index);
            else next.delete(index);
          }
          return next;
        });
      },
      { root },
    );

    const observeMessages = () => {
      const removedIndexes: number[] = [];
      for (const element of observedElements) {
        if (!element.isConnected) {
          removedIndexes.push(Number((element as HTMLElement).dataset.messageIndex));
          observer.unobserve(element);
          observedElements.delete(element);
        }
      }
      if (removedIndexes.length > 0) {
        setVisibleIndexes((current) => {
          const next = new Set(current);
          for (const index of removedIndexes) next.delete(index);
          return next;
        });
      }

      for (const element of root.querySelectorAll("[data-message-index]")) {
        if (observedElements.has(element)) continue;
        observedElements.add(element);
        observer.observe(element);
      }
    };

    observeMessages();
    const mutationObserver = new MutationObserver(observeMessages);
    mutationObserver.observe(root, { childList: true, subtree: true });

    return () => {
      mutationObserver.disconnect();
      observer.disconnect();
    };
  }, [getScrollElement]);

  if (entries.length <= 1) return null;

  return (
    <div
      className={cn(
        "pointer-events-none fixed top-1/2 left-2 z-20 hidden w-10 -translate-y-1/2 transition-[margin] duration-200 @4xl/chat:block",
        !isSidebarCollapsed && "ml-64",
      )}
    >
      <nav
        ref={navRef}
        aria-label="Chat message navigation"
        onPointerLeave={() => setHoveredIndex(null)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocusedIndex(null);
        }}
        className="pointer-events-auto relative flex max-h-[calc(100svh-8rem)] w-10 scrollbar-none flex-col overflow-y-auto"
      >
        {entries.map((entry, index) => {
          const { message } = entry;
          const distance =
            displayedIndex == null ? Number.POSITIVE_INFINITY : Math.abs(index - displayedIndex);
          const scale = distance === 0 ? 1 : distance === 1 ? 0.75 : distance === 2 ? 0.55 : 0.375;

          return (
            <button
              key={message.id}
              type="button"
              aria-label={
                entry.message.role === "user"
                  ? `Scroll to your message ${index + 1}`
                  : `Scroll to assistant message ${index + 1}`
              }
              onPointerEnter={(event) => {
                if (event.pointerType === "touch") return;
                placePreview(event.currentTarget);
                setHoveredIndex(index);
              }}
              onPointerDown={() => setFocusedIndex(null)}
              onFocus={(event) => {
                if (!event.currentTarget.matches(":focus-visible")) return;
                placePreview(event.currentTarget);
                setFocusedIndex(index);
              }}
              onClick={() => onMessageSelect(entry.index)}
              className="text-muted-foreground/40 focus-visible:ring-ring relative flex h-2.5 w-10 shrink-0 cursor-pointer items-center justify-start focus-visible:rounded-sm focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "block h-0.5 w-10 origin-left bg-current transition-transform duration-300 ease-out motion-reduce:transition-none",
                  (isActive(entry) || displayedIndex === index) && "text-muted-foreground",
                )}
                style={{ transform: `scaleX(${scale})` }}
              />
            </button>
          );
        })}
      </nav>
      {displayedEntry && displayedIndex != null ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-12 w-72 -translate-y-1/2"
          style={{ top: previewTop }}
        >
          <Card
            className="border-foreground/10 border ring-0"
            size="sm"
            key={displayedEntry.message.id}
          >
            <CardHeader className="gap-1">
              <CardTitle className="truncate whitespace-nowrap">
                {truncateMessagePreview(
                  displayedEntry.message.role === "user"
                    ? getLastTextPart(displayedEntry.message) || "Empty message"
                    : "Empty message",
                )}
              </CardTitle>
              <CardDescription className="line-clamp-4 leading-5">
                {displayedEntry.response ? (
                  getLastTextPart(displayedEntry.response) || (
                    <em>Message with tools or attachments</em>
                  )
                ) : displayedEntry.message.role === "user" ? (
                  <em>No response</em>
                ) : (
                  getLastTextPart(displayedEntry.message) || (
                    <em>Message with tools or attachments</em>
                  )
                )}
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
