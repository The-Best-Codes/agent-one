import { IconHierarchy3, IconTerminal2, IconWorld, IconZzz } from "@tabler/icons-react";
import { useAtomValue } from "jotai";
import { useState } from "react";

import { Spinner } from "@/components/ui/spinner";
import { BLANK_PAGE_URL } from "@/lib/browser";
import { getFileIconSvg } from "@/lib/file-icons";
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

export function SidePanelTabIcon({
  tab,
  isSnoozed,
  className,
}: {
  tab: SidePanelTab;
  isSnoozed: boolean;
  className?: string;
}) {
  const isLoading = useAtomValue(browserTabStatesAtom)[tab.id]?.loading === true;
  if (tab.subagentCallId) return <IconHierarchy3 className={cn("size-3 shrink-0", className)} />;
  if (tab.commandCallId || tab.isTerminal)
    return <IconTerminal2 className={cn("size-3 shrink-0", className)} />;
  if (tab.filePath) {
    return (
      <span
        className={cn("size-3 shrink-0 [&>svg]:size-full", className)}
        dangerouslySetInnerHTML={{ __html: getFileIconSvg(tab.filePath) }}
      />
    );
  }
  if (isLoading && tab.url !== BLANK_PAGE_URL) return <Spinner size="sm" className={className} />;
  if (isSnoozed) return <IconZzz className={cn("size-3 shrink-0", className)} />;
  if (tab.favicon) return <Favicon key={tab.favicon} src={tab.favicon} className={className} />;
  return <IconWorld className={cn("size-3 shrink-0", className)} />;
}
