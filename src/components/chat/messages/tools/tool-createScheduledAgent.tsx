import { IconClockPlus } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { DEFAULT_DELAY_CUTOFF_SECONDS } from "@/lib/scheduled-agents";

import { getToolInput } from "./tool-input";
import { ScheduledAgentDetails, type ScheduledAgentInput } from "./tool-scheduled-agent-details";
import { ToolUI } from "./tool-ui";

const DEFAULTS: ScheduledAgentInput = {
  delayCutoffMinutes: DEFAULT_DELAY_CUTOFF_SECONDS / 60,
  model: null,
};

export const MessagePartToolCreateScheduledAgent = ({ part }: { part: ToolUIPart }) => {
  const agent: ScheduledAgentInput = {
    ...getToolInput<ScheduledAgentInput>(part),
    ...(part.output as ScheduledAgentInput | undefined),
  };
  const target = agent.title ? `scheduled agent "${agent.title}"` : "a scheduled agent";

  return (
    <ToolUI
      part={part}
      icon={IconClockPlus}
      ask={`create ${target}`}
      running={`Creating ${target}`}
      done={`Created ${target}`}
      details={
        (agent.schedule || agent.prompt) && (
          <ScheduledAgentDetails input={{ ...DEFAULTS, ...agent, title: undefined }} />
        )
      }
    />
  );
};

MessagePartToolCreateScheduledAgent.displayName = "MessagePartToolCreateScheduledAgent";
