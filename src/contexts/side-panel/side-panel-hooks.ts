import { useContext } from "react";

import { SidePanelChatContext } from "./side-panel-context";

export const useSidePanelChatId = () => useContext(SidePanelChatContext);
