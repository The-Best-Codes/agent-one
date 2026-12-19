import { IconLock, IconLockOpen, IconWorld } from "@tabler/icons-react";
import { useAtomValue } from "jotai";
import { toast } from "sonner";

import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { InputGroupButton } from "@/components/ui/input-group";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { adBlockSiteOf, isHostOnSite } from "@/lib/browser";
import { getLogger } from "@/lib/logger";
import { adBlockAllowedSitesAtom, adBlockEnabledAtom, setAdBlockForSite } from "@/lib/side-panel";

const logger = getLogger(import.meta.url);

function isSecure(url: string) {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

function SiteAdBlockSwitch({ url }: { url: string }) {
  const enabled = useAtomValue(adBlockEnabledAtom);
  const allowedSites = useAtomValue(adBlockAllowedSitesAtom);
  const site = adBlockSiteOf(url);
  if (!enabled || !site) return null;

  const blocking = !allowedSites.some((allowed) => isHostOnSite(site, allowed));
  const toggle = (checked: boolean) => {
    setAdBlockForSite(url, checked).catch((error: unknown) => {
      logger.error("Failed to change ad blocking for site:", error);
      toast.error("Couldn't change ad blocking for this site", {
        id: "browser-site-ad-block-error",
      });
    });
  };

  return (
    <>
      <Separator />
      <Field orientation="horizontal">
        <FieldContent>
          <FieldLabel htmlFor="site-ad-blocking">Block ads</FieldLabel>
          <FieldDescription className="truncate">
            {blocking ? `On for ${site}` : `Off for ${site}`}
          </FieldDescription>
        </FieldContent>
        <Switch id="site-ad-blocking" checked={blocking} onCheckedChange={toggle} />
      </Field>
    </>
  );
}

export function SiteInfoPopover({ url, disabled }: { url: string; disabled: boolean }) {
  if (disabled) {
    return (
      <InputGroupButton size="icon-xs" aria-label="Site information" inert>
        <IconWorld />
      </InputGroupButton>
    );
  }

  const secure = isSecure(url);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <InputGroupButton
          size="icon-xs"
          aria-label="Site information"
          data-agentone-browser-snapshot-trigger
        >
          {secure ? <IconLock /> : <IconLockOpen />}
        </InputGroupButton>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        <PopoverHeader>
          <PopoverTitle>{secure ? "Connection is secure" : "Connection isn't secure"}</PopoverTitle>
          <PopoverDescription>
            {secure
              ? "Information you send to this site is encrypted."
              : "Don't enter passwords or payment details on this site."}
          </PopoverDescription>
        </PopoverHeader>
        <SiteAdBlockSwitch url={url} />
      </PopoverContent>
    </Popover>
  );
}
