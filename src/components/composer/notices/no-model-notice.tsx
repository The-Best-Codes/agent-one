import { IconKey } from "@tabler/icons-react";

import { SettingsLink } from "@/components/settings/settings-link";
import { Button } from "@/components/ui/button";
import { useApiKeys } from "@/contexts/api-keys/api-keys-hooks";
import {
  getBillingUsageSummary,
  isAgentOneAccountProvisioning,
} from "@/contexts/web-auth/web-auth-context";
import { useWebAuth } from "@/contexts/web-auth/web-auth-hooks";
import { useModelCatalog } from "@/hooks/ai/use-model-catalog";

export const ComposerNoModelNotice = () => {
  const { hasAvailableModels } = useModelCatalog();
  const { isApiKeysLoading } = useApiKeys();
  const { user, isLoading, customerState, billingLoading, billingError } = useWebAuth();
  const usageSummary = getBillingUsageSummary(customerState);
  const isProvisioning =
    Boolean(user) &&
    !billingLoading &&
    !billingError &&
    isAgentOneAccountProvisioning(usageSummary);

  if (isApiKeysLoading || isLoading || hasAvailableModels || billingLoading || isProvisioning) {
    return null;
  }

  return (
    <div className="bg-muted/50 border-muted-foreground/20 text-foreground mb-0 flex w-full flex-row items-center justify-between gap-2 rounded-none border p-2 @lg/chat:mb-2 @lg/chat:rounded-md">
      <div className="flex max-h-24 w-full flex-col items-start overflow-auto">
        <span className="text-lg font-bold">No Models Available</span>
        <span className="text-base">
          <SettingsLink id="setting-hide-agentone-models" className="underline">
            Sign in and ensure "Hide AgentOne models" is disabled,
          </SettingsLink>{" "}
          or configure a provider in settings to start chatting.
        </span>
      </div>
      <div className="flex flex-row items-center gap-2">
        <Button asChild variant="default">
          <SettingsLink id="setting-built-in-providers" data-icon="inline-start">
            <IconKey data-icon="inline-start" />
            Settings
          </SettingsLink>
        </Button>
      </div>
    </div>
  );
};
