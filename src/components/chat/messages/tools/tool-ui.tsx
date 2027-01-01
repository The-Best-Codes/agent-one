import {
  type Icon,
  IconChevronDown,
  IconCircleCheck,
  IconCircleX,
  IconX,
} from "@tabler/icons-react";
import type { DynamicToolUIPart, ToolUIPart } from "ai";
import { Fragment, type ReactNode, useContext, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemFooter,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/native/accordion";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import { useChatApprovalHandler } from "@/contexts/chat/chat-hooks";
import { TOOL_CANCELLED_BY_USER_SYMBOL } from "@/lib/constants";
import { cn } from "@/lib/utils";

import { ToolTitleOnlyContext } from "./tool-title-context";

const TONE_CLASS_NAMES = {
  default: "text-foreground",
  muted: "text-muted-foreground",
  error: "text-destructive",
};

const ROW_ICON_CLASS_NAME = "absolute inset-0 size-4 transition-[opacity,scale] duration-200";

function withPrefix(prefix: string, node: ReactNode) {
  return typeof node === "string" ? (
    `${prefix} ${node}`
  ) : (
    <>
      {prefix} {node}
    </>
  );
}

function ToolRow({
  icon: RowIcon,
  label,
  suffix,
  tone = "default",
  isRunning = false,
  children,
}: {
  icon: Icon;
  label: ReactNode;
  suffix?: string;
  tone?: keyof typeof TONE_CLASS_NAMES;
  isRunning?: boolean;
  children?: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);

  const heading = (
    <>
      <span className="min-w-0 truncate" title={typeof label === "string" ? label : undefined}>
        {label}
      </span>
      {suffix && <span className="shrink-0">{suffix}</span>}
    </>
  );

  if (!children) {
    return (
      <div
        className={cn(
          "flex w-fit max-w-[min(100%,var(--container-2xl))] min-w-0 items-center gap-1 text-sm font-bold",
          TONE_CLASS_NAMES[tone],
        )}
      >
        {isRunning ? <Spinner /> : <RowIcon className="size-4 shrink-0" />}
        {heading}
      </div>
    );
  }

  const iconClassName = cn(
    ROW_ICON_CLASS_NAME,
    "group-hover/tool-row:scale-0 group-hover/tool-row:opacity-0",
    isOpen && "scale-0 opacity-0",
  );

  return (
    <Accordion
      type="single"
      collapsible
      onValueChange={(value) => setIsOpen(value === "details")}
      className="max-w-2xl min-w-0 text-sm has-[.cm-editor]:w-full"
    >
      <AccordionItem
        value="details"
        className={cn(
          "group/tool-row border-border w-fit max-w-full has-[.cm-editor]:w-full rounded-lg border-0 transition-[padding] duration-200",
          isOpen && "border border-b! p-2",
        )}
      >
        <AccordionTrigger
          icon={
            <span className="relative block size-4">
              {isRunning ? (
                <Spinner className={iconClassName} />
              ) : (
                <RowIcon className={iconClassName} />
              )}
              <IconChevronDown
                className={cn(
                  ROW_ICON_CLASS_NAME,
                  "scale-0 opacity-0 group-hover/tool-row:scale-100 group-hover/tool-row:opacity-100",
                  isOpen && "scale-100 opacity-100",
                )}
              />
            </span>
          }
          iconPosition="left"
          shouldRotateIcon
          className={cn(
            "justify-start gap-1 p-0 font-bold hover:no-underline *:data-[slot=accordion-icon]:text-current",
            TONE_CLASS_NAMES[tone],
          )}
        >
          {heading}
        </AccordionTrigger>
        <AccordionContent className="flex flex-col gap-2 p-0 pt-2">{children}</AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function ToolApproval({
  id,
  icon: ApprovalIcon,
  ask,
  approveLabel,
  denyLabel,
  isDestructive,
  children,
}: {
  id: string;
  icon: Icon;
  ask: ReactNode;
  approveLabel: string;
  denyLabel: string;
  isDestructive: boolean;
  children?: ReactNode;
}) {
  const approvalHandler = useChatApprovalHandler();

  return (
    <Item variant="outline" size="xs" className={cn("max-w-2xl", !children && "w-fit")}>
      <ItemContent className="min-w-52">
        <ItemTitle className="line-clamp-none flex max-w-full items-start gap-1 font-bold">
          <ApprovalIcon className={cn("h-lh w-4 shrink-0", isDestructive && "text-destructive")} />
          <span className="min-w-0 wrap-anywhere">{withPrefix("AgentOne wants to", ask)}</span>
        </ItemTitle>
      </ItemContent>
      {children && (
        <ItemFooter className="min-w-0">
          <ScrollArea
            type="always"
            className="**:data-[slot=scroll-area-thumb]:bg-muted-foreground/50 w-full min-w-0"
            viewportClassName="max-h-96 *:block!"
          >
            <div className="flex flex-col gap-2">{children}</div>
          </ScrollArea>
        </ItemFooter>
      )}
      <ItemActions className="ml-auto">
        <Button
          size="sm"
          variant="outline"
          onClick={() => approvalHandler?.({ id, approved: false })}
        >
          <IconX data-icon="inline-start" />
          {denyLabel}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => approvalHandler?.({ id, approved: true })}
        >
          <IconCircleCheck data-icon="inline-start" />
          {approveLabel}
        </Button>
      </ItemActions>
    </Item>
  );
}

export interface ToolUIProps {
  part: ToolUIPart | DynamicToolUIPart;
  icon: Icon;
  ask: ReactNode;
  running: ReactNode;
  done: ReactNode;
  failed?: ReactNode;
  details?: ReactNode;
  result?: ReactNode;
  error?: ReactNode;
  isRunning?: boolean;
  isDestructive?: boolean;
  approveLabel?: string;
  denyLabel?: string;
}

export function ToolUI({
  part,
  icon,
  ask,
  running,
  done,
  failed = withPrefix("Couldn't", ask),
  details,
  result,
  error,
  isRunning = false,
  isDestructive = false,
  approveLabel = "Approve",
  denyLabel = "Deny",
}: ToolUIProps) {
  const isTitleOnly = useContext(ToolTitleOnlyContext);

  if (isTitleOnly) {
    return (
      <span className="block min-w-0 truncate">
        {part.state === "input-streaming" ? withPrefix("Preparing to", ask) : running}
      </span>
    );
  }

  if (part.state === "approval-requested") {
    return (
      <ToolApproval
        id={part.approval.id}
        icon={icon}
        ask={ask}
        approveLabel={approveLabel}
        denyLabel={denyLabel}
        isDestructive={isDestructive}
      >
        {details}
      </ToolApproval>
    );
  }

  if (part.state === "input-streaming") {
    return <ToolRow icon={icon} label={withPrefix("Preparing to", ask)} isRunning />;
  }

  const isDenied =
    part.state === "output-denied" ||
    (part.state === "approval-responded" && !part.approval.approved);
  const isCancelled =
    part.state === "output-error" && part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL;

  if (isDenied || isCancelled) {
    return (
      <ToolRow
        icon={IconCircleX}
        label={running}
        suffix={isDenied ? "(denied)" : "(cancelled)"}
        tone="muted"
      >
        {details}
      </ToolRow>
    );
  }

  if (part.state === "output-error" || error) {
    return (
      <ToolRow icon={IconCircleX} label={failed} tone="error">
        {details}
        <div className="text-destructive/80 max-h-64 overflow-auto wrap-break-word whitespace-pre-wrap">
          {error || part.errorText || "Unknown error"}
        </div>
      </ToolRow>
    );
  }

  if (part.state !== "output-available" || isRunning) {
    return (
      <ToolRow icon={icon} label={running} isRunning>
        {part.state === "output-available" ? result : details}
      </ToolRow>
    );
  }

  return (
    <ToolRow icon={icon} label={done}>
      {details || result ? (
        <>
          {details}
          {result}
        </>
      ) : null}
    </ToolRow>
  );
}

export function ToolMeta({ items }: { items: ReactNode[] }) {
  const visibleItems = items.filter(Boolean);
  if (visibleItems.length === 0) return null;

  return (
    <div className="text-muted-foreground text-xs wrap-break-word">
      {visibleItems.map((item, index) => (
        <Fragment key={index}>
          {index > 0 && " · "}
          {item}
        </Fragment>
      ))}
    </div>
  );
}

export function ToolBlock({ isCode = false, children }: { isCode?: boolean; children: ReactNode }) {
  return (
    <div
      className={cn(
        "bg-muted text-foreground max-h-64 overflow-auto in-data-[slot=item-footer]:max-h-none rounded-md px-2 py-1.5 text-xs wrap-anywhere whitespace-pre-wrap",
        isCode && "font-mono",
      )}
    >
      {children}
    </div>
  );
}

export function ToolList({ children }: { children: ReactNode }) {
  return (
    <ItemGroup className="max-h-96 overflow-y-auto in-data-[slot=item-footer]:max-h-none">
      {children}
    </ItemGroup>
  );
}

export function ToolListItem({
  title,
  badge,
  description,
}: {
  title: ReactNode;
  badge?: ReactNode;
  description?: ReactNode;
}) {
  return (
    <Item size="xs" role="listitem" className="border-0 p-0">
      <ItemContent className="min-w-0">
        <ItemTitle className="line-clamp-none flex max-w-full">
          <span className="min-w-0 wrap-anywhere">{title}</span>
          {badge}
        </ItemTitle>
        {description && (
          <div className="text-muted-foreground text-xs wrap-anywhere">{description}</div>
        )}
      </ItemContent>
    </Item>
  );
}
