import { IconStack2 } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";
import { useAtomValue } from "jotai";

import { Badge } from "@/components/ui/badge";
import { backgroundTasksAtom } from "@/lib/ai/background-tasks";
import { formatNumber } from "@/lib/intl";

import { getToolInput } from "./tool-input";
import { ToolBlock, ToolList, ToolListItem, ToolUI } from "./tool-ui";

interface BackgroundTasksInput {
  action: "list" | "read" | "stop";
  taskId: string;
}

interface BackgroundTasksOutput {
  title?: string;
  status?: "running" | "finished" | "stopped";
  output?: string;
  tasks?: { taskId: string; title?: string; status?: "running" | "finished" }[];
}

function describeResult(
  action: BackgroundTasksInput["action"] | undefined,
  target: string,
  { status, tasks = [] }: BackgroundTasksOutput,
) {
  if (action === "stop") {
    return status === "finished"
      ? `Tried to stop ${target}, but it had already finished`
      : `Stopped ${target}`;
  }
  if (action === "read") return `Checked ${target}${status ? ` (${status})` : ""}`;
  const runningCount = tasks.filter((task) => task.status === "running").length;
  return `Checked ${target} (${runningCount > 0 ? formatNumber(runningCount) : "none"} running)`;
}

export const MessagePartToolBackgroundTasks = ({ part }: { part: ToolUIPart }) => {
  const { action, taskId = "" } = getToolInput<BackgroundTasksInput>(part);
  const output = (part.output ?? {}) as BackgroundTasksOutput;
  const tasks = useAtomValue(backgroundTasksAtom);

  const title = output.title ?? tasks.get(taskId)?.title;
  const isSingle = action === "read" || action === "stop";
  const target = isSingle
    ? title
      ? `background task "${title}"`
      : "a background task"
    : "background tasks";
  const isStop = action === "stop";

  return (
    <ToolUI
      part={part}
      icon={IconStack2}
      ask={`${isStop ? "stop" : "check"} ${target}`}
      running={`${isStop ? "Stopping" : "Checking"} ${target}`}
      done={describeResult(action, target, output)}
      result={
        output.tasks?.length ? (
          <ToolList>
            {output.tasks.map((task) => (
              <ToolListItem
                key={task.taskId}
                title={task.title ?? "Untitled task"}
                badge={task.status === "running" && <Badge variant="secondary">Running</Badge>}
              />
            ))}
          </ToolList>
        ) : (
          output.output && <ToolBlock isCode>{output.output}</ToolBlock>
        )
      }
    />
  );
};

MessagePartToolBackgroundTasks.displayName = "MessagePartToolBackgroundTasks";
