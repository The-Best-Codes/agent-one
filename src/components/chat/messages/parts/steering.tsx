import { IconHierarchy3, IconTerminal2 } from "@tabler/icons-react";
import type { Experimental_SteeringMessageUIPart as SteeringMessageUIPart } from "ai";

import { ToolSidePanelButton } from "@/components/chat/messages/tools/tool-side-panel-button";
import { useSidePanelChatId } from "@/contexts/side-panel/side-panel-hooks";
import { getBackgroundNotice } from "@/lib/ai/background-tasks";
import { truncateText } from "@/lib/intl";
import { openCommandTab, openSubagentTab } from "@/lib/side-panel";

export const MessagePartSteering = ({ part }: { part: SteeringMessageUIPart }) => {
  const chatId = useSidePanelChatId();
  const notice = part.parts.map(getBackgroundNotice).find(Boolean);

  if (!notice) return null;

  const isCommand = notice.kind === "command";
  const title = truncateText(notice.title, 96, "...");
  const openTab = isCommand ? openCommandTab : openSubagentTab;

  return (
    <ToolSidePanelButton
      icon={isCommand ? IconTerminal2 : IconHierarchy3}
      title={isCommand ? "Open output in side panel" : "Open transcript in side panel"}
      disabled={!chatId}
      className="text-muted-foreground"
      onClick={() => chatId && openTab(chatId, part.id, title)}
    >
      Background {notice.kind} finished: {title}
    </ToolSidePanelButton>
  );
};
