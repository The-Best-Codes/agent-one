import { deepEqual } from "fast-equals";
import { useAtomValue } from "jotai";
import { selectAtom } from "jotai/utils";
import { useMemo } from "react";

import { normalizeSidePanel, sidePanelsAtom } from "@/lib/side-panel";

export function useChatSidePanel(chatId: string) {
  const panelAtom = useMemo(
    () => selectAtom(sidePanelsAtom, (panels) => normalizeSidePanel(panels[chatId]), deepEqual),
    [chatId],
  );
  return useAtomValue(panelAtom);
}
