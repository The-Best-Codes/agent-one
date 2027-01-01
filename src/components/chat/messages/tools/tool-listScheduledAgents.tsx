import { IconClockSearch } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { ScheduledAgentSchedule } from "@/components/scheduled-agents/scheduled-agent-schedule";
import { Badge } from "@/components/ui/badge";
import { formatCount } from "@/lib/intl";

import type { ScheduledAgentInput } from "./tool-scheduled-agent-details";
import { ToolList, ToolListItem, ToolUI } from "./tool-ui";

const parseOutput = (output: unknown): ScheduledAgentInput[] => {
  const agents = Array.isArray(output)
    ? output
    : (output as { agents?: unknown } | undefined)?.agents;
  return Array.isArray(agents) ? (agents as ScheduledAgentInput[]) : [];
};

export const MessagePartToolListScheduledAgents = ({ part }: { part: ToolUIPart }) => {
  const agents = parseOutput(part.output);

  return (
    <ToolUI
      part={part}
      icon={IconClockSearch}
      ask="look at your scheduled agents"
      running="Looking at your scheduled agents"
      done={`Found ${formatCount(agents.length, { one: "scheduled agent", other: "scheduled agents" })}`}
      result={
        agents.length > 0 && (
          <ToolList>
            {agents.map((agent, index) => (
              <ToolListItem
                key={agent.id ?? index}
                title={agent.title ?? agent.id ?? `Agent ${index + 1}`}
                badge={agent.enabled === false && <Badge variant="secondary">Paused</Badge>}
                description={agent.schedule && <ScheduledAgentSchedule cron={agent.schedule} />}
              />
            ))}
          </ToolList>
        )
      }
    />
  );
};

MessagePartToolListScheduledAgents.displayName = "MessagePartToolListScheduledAgents";
