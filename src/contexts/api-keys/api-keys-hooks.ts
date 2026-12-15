import { useContext } from "react";

import { ApiKeysContext, type ApiKeysContextType } from "./api-keys-context";

export const useApiKeys = (): ApiKeysContextType => {
  const context = useContext(ApiKeysContext);
  if (context === undefined) {
    throw new Error("useApiKeys must be used within an ApiKeysProvider");
  }
  return context;
};
