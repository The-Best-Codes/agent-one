import { useAtomValue } from "jotai";
import { useLayoutEffect, useRef } from "react";

import { usePersistence } from "@/contexts/persistence/persistence-hooks";
import { useTheme } from "@/hooks/use-theme";
import { getProject, projectsLoadedAtom } from "@/lib/projects";
import { closeSidePanelTab, getTerminalTabCwd, setTerminalTabCwd } from "@/lib/side-panel";
import { attachTerminalSession, setTerminalSessionTheme } from "@/lib/terminal";

export function TerminalTabView({ chatId, tabId }: { chatId: string; tabId: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const { loadChatMetadata, isMetadataLoaded } = usePersistence();
  const isReady = useAtomValue(projectsLoadedAtom) && isMetadataLoaded;
  const folder = isReady ? getProject(loadChatMetadata(chatId).projectId)?.folder : undefined;

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || !isReady) return;
    return attachTerminalSession(tabId, host, {
      cwd: getTerminalTabCwd(tabId) ?? folder,
      onCwdChange: (cwd) => setTerminalTabCwd(tabId, cwd),
      onExit: () => closeSidePanelTab(chatId, tabId),
    });
  }, [chatId, tabId, folder, isReady]);

  useLayoutEffect(() => {
    if (isReady) setTerminalSessionTheme(tabId, resolvedTheme);
  }, [tabId, isReady, resolvedTheme]);

  return <div ref={hostRef} className="min-h-0 flex-1" data-testid="terminal-tab" />;
}
