import { useAtomValue } from "jotai";
import { Toaster } from "sonner";

import { sidePanelWidthAtom } from "@/lib/side-panel";

const TOAST_OFFSET = 24;
const TOAST_MOBILE_OFFSET = 16;

export function AppToaster() {
  const sidePanelWidth = useAtomValue(sidePanelWidthAtom);

  return (
    <Toaster
      className="pointer-events-auto!"
      position="top-right"
      richColors
      closeButton
      offset={{ right: TOAST_OFFSET + sidePanelWidth }}
      mobileOffset={{ right: TOAST_MOBILE_OFFSET + sidePanelWidth }}
    />
  );
}
