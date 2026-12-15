import { createContext } from "react";

import type { ToolsContextType } from "./tools-provider";

export const ToolsContext = createContext<ToolsContextType | undefined>(undefined);
