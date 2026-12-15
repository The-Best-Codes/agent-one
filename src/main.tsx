import "zod/compile";
import React, { Suspense } from "react";
import ReactDOM from "react-dom/client";

import { DisableBrowserContextMenu } from "@/components/app/disable-browser-context-menu";
import ErrorBoundary from "@/components/app/error-boundary";
import { ThemeRegistry } from "@/components/theme/theme-registry";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ApiKeysProvider } from "@/contexts/api-keys/api-keys-provider";
import { ModelProvider } from "@/contexts/model/model-provider";
import { PersistenceProvider } from "@/contexts/persistence/persistence-provider";
import { ToolsProvider } from "@/contexts/tools/tools-provider";
import { UpdateProvider } from "@/contexts/update/update-provider";
import { WebAuthProvider } from "@/contexts/web-auth/web-auth-provider";
import SuspenseFallback from "@/routes/suspense-fallback";

import App from "./App";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <DisableBrowserContextMenu />
      <ThemeRegistry />
      <WebAuthProvider>
        <PersistenceProvider>
          <ApiKeysProvider>
            <ToolsProvider>
              <ModelProvider>
                <UpdateProvider>
                  <Suspense fallback={<SuspenseFallback />}>
                    <TooltipProvider delayDuration={700}>
                      <App />
                    </TooltipProvider>
                  </Suspense>
                </UpdateProvider>
              </ModelProvider>
            </ToolsProvider>
          </ApiKeysProvider>
        </PersistenceProvider>
      </WebAuthProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
