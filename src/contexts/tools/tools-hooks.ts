import { useContext } from "react";

import { ToolsContext } from "./tools-context";
import { type ToolsContextType } from "./tools-provider";

export const useTools = (): ToolsContextType => {
  const context = useContext(ToolsContext);
  if (context === undefined) {
    throw new Error("useTools must be used within a ToolsProvider");
  }
  return context;
};
