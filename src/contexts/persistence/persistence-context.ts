import { createContext } from "react";

import type { PersistenceContextType } from "./persistence-provider";

export const PersistenceContext = createContext<PersistenceContextType | undefined>(undefined);
