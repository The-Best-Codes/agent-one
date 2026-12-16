import { IconLock, IconLockOpen, IconWorld } from "@tabler/icons-react";

import { InputGroupButton } from "@/components/ui/input-group";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";

function isSecure(url: string) {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

export function SiteInfoPopover({ url, disabled }: { url: string; disabled: boolean }) {
  if (disabled) return <IconWorld className="opacity-50" />;

  const secure = isSecure(url);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <InputGroupButton size="icon-xs" aria-label="Site information">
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
      </PopoverContent>
    </Popover>
  );
}
