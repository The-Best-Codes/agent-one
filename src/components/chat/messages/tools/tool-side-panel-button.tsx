import { type Icon, IconLayoutSidebarRightExpand } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

const ICON_CLASS_NAME =
  "transition-[opacity,scale] duration-200 group-enabled/tool:group-hover/tool:scale-0 group-enabled/tool:group-hover/tool:opacity-0";

export function ToolSidePanelButton({
  icon: ToolIcon,
  isRunning = false,
  title,
  disabled,
  className,
  onClick,
  children,
}: {
  icon: Icon;
  isRunning?: boolean;
  title: string;
  disabled?: boolean;
  className?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "group/tool text-foreground focus-visible:ring-ring/50 flex max-w-full min-w-0 cursor-pointer items-center gap-1 self-start rounded-md text-left text-sm font-bold outline-none focus-visible:ring-[3px] disabled:cursor-default",
        className,
      )}
    >
      <span className="relative size-4 shrink-0">
        {isRunning ? (
          <Spinner className={cn("absolute inset-0", ICON_CLASS_NAME)} />
        ) : (
          <ToolIcon className={cn("absolute inset-0 size-4", ICON_CLASS_NAME)} />
        )}
        <IconLayoutSidebarRightExpand className="absolute inset-0 size-4 scale-0 opacity-0 transition-[opacity,scale] duration-200 group-enabled/tool:group-hover/tool:scale-100 group-enabled/tool:group-hover/tool:opacity-100" />
      </span>
      <span className="max-w-2xl min-w-0 truncate">{children}</span>
    </button>
  );
}

export function ToolSidePanelIconButton({
  title,
  onClick,
}: {
  title: string;
  onClick: () => void;
}) {
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      className="-my-0.5"
      title={title}
      aria-label={title}
      onClick={onClick}
    >
      <IconLayoutSidebarRightExpand />
    </Button>
  );
}
