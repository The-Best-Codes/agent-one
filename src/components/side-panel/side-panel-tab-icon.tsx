import { IconHistory, IconWorld } from "@tabler/icons-react";
import { useAtomValue } from "jotai";
import { useState } from "react";

import { Spinner } from "@/components/ui/spinner";
import { BLANK_PAGE_URL } from "@/lib/browser";
import { type BrowserPanelTab, browserTabStatesAtom, type SidePanelTab } from "@/lib/side-panel";
import { cn } from "@/lib/utils";

export function Favicon({ src, className }: { src: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <IconWorld className={cn("size-3 shrink-0", className)} />;
  return (
    <img
      src={src}
      alt=""
      referrerPolicy="no-referrer"
      draggable={false}
      className={cn("size-3 shrink-0 rounded-xs object-contain", className)}
      onError={() => setFailed(true)}
    />
  );
}

export function SidePanelTabIcon({ tab }: { tab: SidePanelTab }) {
  if (tab.type === "history") return <IconHistory className="size-3 shrink-0" />;
  return <BrowserTabIcon tab={tab} />;
}

function BrowserTabIcon({ tab }: { tab: BrowserPanelTab }) {
  const isLoading = useAtomValue(browserTabStatesAtom)[tab.id]?.loading === true;
  if (isLoading && tab.url !== BLANK_PAGE_URL) return <Spinner size="sm" />;
  if (tab.favicon) return <Favicon key={tab.favicon} src={tab.favicon} />;
  return <IconWorld className="size-3 shrink-0" />;
}
