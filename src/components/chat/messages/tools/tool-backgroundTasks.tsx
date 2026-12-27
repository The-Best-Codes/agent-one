import { IconStack2 } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { Spinner } from "@/components/ui/spinner";

import { MessagePartToolCall } from "./tool-call";

const LABELS = {
  list: { running: "Checking background tasks...", done: "Checked background tasks" },
  read: { running: "Checking a background task...", done: "Checked a background task" },
  stop: { running: "Stopping a background task...", done: "Stopped a background task" },
};

export const MessagePartToolBackgroundTasks = ({ part }: { part: ToolUIPart }) => {
  const action = (part.input as { action?: keyof typeof LABELS } | undefined)?.action;
  const labels = LABELS[action ?? "list"] ?? LABELS.list;

  switch (part.state) {
    case "input-streaming":
    case "input-available":
      return (
        <div className="flex items-center gap-1">
          <Spinner />
          <span className="text-foreground text-sm font-bold">{labels.running}</span>
        </div>
      );

    case "output-available":
      return (
        <div className="flex items-center gap-1">
          <IconStack2 className="text-foreground size-4 shrink-0" />
          <span className="text-foreground text-sm font-bold">{labels.done}</span>
        </div>
      );

    default:
      return <MessagePartToolCall part={part} />;
  }
};

MessagePartToolBackgroundTasks.displayName = "MessagePartToolBackgroundTasks";
