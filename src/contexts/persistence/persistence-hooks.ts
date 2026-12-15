import { useContext } from "react";

import { PersistenceContext } from "./persistence-context";
import type { PersistenceContextType } from "./persistence-provider";

export const usePersistence = (): PersistenceContextType => {
  const context = useContext(PersistenceContext);
  if (context === undefined) {
    throw new Error("usePersistence must be used within a PersistenceProvider");
  }
  return context;
};
