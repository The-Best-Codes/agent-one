import { IconClockEdit } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { useScheduledAgent } from "@/hooks/use-scheduled-agent";

import { getToolInput } from "./tool-input";
import { ScheduledAgentDetails, type ScheduledAgentInput } from "./tool-scheduled-agent-details";
import { ToolUI } from "./tool-ui";

export const MessagePartToolUpdateScheduledAgent = ({ part }: { part: ToolUIPart }) => {
  const input = getToolInput<ScheduledAgentInput>(part);
  const output = part.output as ScheduledAgentInput | undefined;
  const current = useScheduledAgent(part.state === "output-available" ? undefined : input.id);
  const name = output?.title ?? current?.title ?? input.title ?? input.id;
  const target = name ? `scheduled agent "${name}"` : "a scheduled agent";

  return (
    <ToolUI
      part={part}
      icon={IconClockEdit}
      ask={`update ${target}`}
      running={`Updating ${target}`}
      done={`Updated ${target}`}
      details={
        Object.keys(input).some((key) => key !== "id") && (
          <ScheduledAgentDetails
            input={output ? { ...input, ...output, title: undefined } : input}
            current={part.state === "approval-requested" ? current : undefined}
          />
        )
      }
    />
  );
};

MessagePartToolUpdateScheduledAgent.displayName = "MessagePartToolUpdateScheduledAgent";
