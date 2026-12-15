import { createContext } from "react";

import type { ModelContextType } from "./model-provider";

export const ModelContext = createContext<ModelContextType | undefined>(undefined);
