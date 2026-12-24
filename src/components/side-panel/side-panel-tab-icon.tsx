import { IconHierarchy3, IconTerminal2, IconWorld, IconZzz } from "@tabler/icons-react";
import { useAtomValue } from "jotai";
import { useState } from "react";

import { Spinner } from "@/components/ui/spinner";
import { BLANK_PAGE_URL } from "@/lib/browser";
import { browserTabStatesAtom, type SidePanelTab } from "@/lib/side-panel";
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

export function SidePanelTabIcon({ tab, isSnoozed }: { tab: SidePanelTab; isSnoozed: boolean }) {
  const isLoading = useAtomValue(browserTabStatesAtom)[tab.id]?.loading === true;
  if (tab.subagentCallId) return <IconHierarchy3 className="size-3 shrink-0" />;
  if (tab.commandCallId || tab.isTerminal) return <IconTerminal2 className="size-3 shrink-0" />;
  if (isLoading && tab.url !== BLANK_PAGE_URL) return <Spinner size="sm" />;
  if (isSnoozed) return <IconZzz className="size-3 shrink-0" />;
  if (tab.favicon) return <Favicon key={tab.favicon} src={tab.favicon} />;
  return <IconWorld className="size-3 shrink-0" />;
}
