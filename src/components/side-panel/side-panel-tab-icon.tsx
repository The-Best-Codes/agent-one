import { IconHistory, IconWorld } from "@tabler/icons-react";
import { useAtomValue } from "jotai";
import { useState } from "react";

import { Spinner } from "@/components/ui/spinner";
import { BLANK_PAGE_URL } from "@/lib/browser";
import { type BrowserPanelTab, browserTabStatesAtom, type SidePanelTab } from "@/lib/side-panel";

export function Favicon({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <IconWorld className="size-3.5 shrink-0" />;
  return (
    <img
      src={src}
      alt=""
      referrerPolicy="no-referrer"
      draggable={false}
      className="size-3.5 shrink-0 rounded-xs object-contain"
      onError={() => setFailed(true)}
    />
  );
}

export function SidePanelTabIcon({ tab }: { tab: SidePanelTab }) {
  if (tab.type === "history") return <IconHistory className="size-3.5 shrink-0" />;
  return <BrowserTabIcon tab={tab} />;
}

function BrowserTabIcon({ tab }: { tab: BrowserPanelTab }) {
  const isLoading = useAtomValue(browserTabStatesAtom)[tab.id]?.loading === true;
  if (isLoading && tab.url !== BLANK_PAGE_URL) return <Spinner className="size-3.5 shrink-0" />;
  if (tab.favicon) return <Favicon key={tab.favicon} src={tab.favicon} />;
  return <IconWorld className="size-3.5 shrink-0" />;
}
