import type { ReactNode } from "react";

import { ScheduledAgentSchedule } from "@/components/scheduled-agents/scheduled-agent-schedule";
import { useModelCatalog } from "@/hooks/ai/use-model-catalog";
import {
  delayCutoffMinutesToSeconds,
  describeDelayCutoff,
  resolveDelayCutoffSeconds,
  type ScheduledAgent,
} from "@/lib/scheduled-agents";

import { ToolCodeView } from "./tool-code-view";
import { ToolBlock, ToolMeta } from "./tool-ui";

export interface ScheduledAgentInput {
  id?: string;
  title?: string;
  schedule?: string;
  prompt?: string;
  delayCutoffMinutes?: number | null;
  delayCutoffSeconds?: number | null;
  model?: string | null;
  modelId?: string | null;
  enabled?: boolean;
}

function getDelayCutoffSeconds(input: ScheduledAgentInput) {
  if (input.delayCutoffSeconds !== undefined) return input.delayCutoffSeconds;
  return input.delayCutoffMinutes === undefined
    ? undefined
    : delayCutoffMinutesToSeconds(input.delayCutoffMinutes);
}

function compare<T>(next: T | undefined, previous: T | undefined, render: (value: T) => ReactNode) {
  if (next === undefined || next === previous) return null;
  if (previous === undefined) return render(next);
  return (
    <>
      <span className="line-through">{render(previous)}</span>{" "}
      <span className="text-foreground">{render(next)}</span>
    </>
  );
}

export function ScheduledAgentDetails({
  input,
  current,
}: {
  input: ScheduledAgentInput;
  current?: ScheduledAgent;
}) {
  const { getModelById } = useModelCatalog();
  const modelId = input.modelId === undefined ? input.model : input.modelId;
  const delayCutoffSeconds = getDelayCutoffSeconds(input);

  const items = [
    compare(input.title, current?.title, (title) => (current ? title : `Rename to "${title}"`)),
    compare(input.schedule, current?.schedule, (schedule) => (
      <ScheduledAgentSchedule cron={schedule} />
    )),
    compare(input.enabled, current?.enabled, (enabled) => (enabled ? "On" : "Paused")),
    compare(
      delayCutoffSeconds === undefined ? undefined : resolveDelayCutoffSeconds(delayCutoffSeconds),
      current && resolveDelayCutoffSeconds(current.delayCutoffSeconds),
      describeDelayCutoff,
    ),
    compare(
      modelId === undefined ? undefined : modelId || "",
      current && (current.modelId ?? ""),
      (id) => (id ? (getModelById(id)?.name ?? id) : "Same model as new chats"),
    ),
  ];

  return (
    <>
      {current ? (
        items.map((item, index) => item && <ToolMeta key={index} items={[item]} />)
      ) : (
        <ToolMeta items={items} />
      )}
      {input.prompt &&
        input.prompt !== current?.prompt &&
        (current ? (
          <ToolCodeView path="prompt.md" original={current.prompt} content={input.prompt} />
        ) : (
          <ToolBlock>{input.prompt}</ToolBlock>
        ))}
    </>
  );
}
