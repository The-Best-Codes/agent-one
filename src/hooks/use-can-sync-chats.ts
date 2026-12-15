import { useAtomValue } from "jotai";

import { getActivePaidSubscription } from "@/contexts/web-auth/web-auth-context";
import { useWebAuth } from "@/contexts/web-auth/web-auth-hooks";
import { skipPlanChecksAtom } from "@/lib/jotai/device-atoms";

export function useCanSyncChats(): boolean {
  const { customerState } = useWebAuth();
  const skipPlanChecks = useAtomValue(skipPlanChecksAtom);
  return skipPlanChecks || Boolean(customerState && getActivePaidSubscription(customerState));
}
