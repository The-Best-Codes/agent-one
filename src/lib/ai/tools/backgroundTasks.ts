import { tool } from "ai";
import { z } from "zod";

import { type BackgroundTask, getChatBackgroundTasks } from "@/lib/ai/background-tasks";

function describeTask(task: BackgroundTask) {
  return {
    taskId: task.id,
    kind: task.kind,
    title: task.title,
    status: task.result ? "finished" : "running",
    startedAt: new Date(task.startedAt).toISOString(),
  };
}

export const createBackgroundTasksTool = (chatId: string) =>
  tool({
    description:
      "Check on or stop commands and subagents running in the background of this chat. Use list to see them, read to get one's output so far, and stop to end one you don't need anymore, like a dev server. Don't use this to wait for a task: you get an automatic message when it finishes, unless you turned that off.",
    inputSchema: z.object({
      action: z.enum(["list", "read", "stop"]),
      taskId: z.string().optional().describe("The task ID. Required for read and stop."),
    }),
    execute: async ({ action, taskId }) => {
      const tasks = getChatBackgroundTasks(chatId);
      if (action === "list") return { tasks: tasks.map(describeTask) };

      const task = tasks.find(({ id }) => id === taskId);
      if (!task) {
        throw new Error(
          `No background task with ID "${taskId ?? ""}" is running. If it already finished, its result is in this chat.`,
        );
      }

      if (action === "stop") {
        const wasRunning = !task.result;
        if (wasRunning) await task.stop();
        return { ...describeTask(task), status: wasRunning ? "stopped" : "finished" };
      }

      return { ...describeTask(task), output: task.result?.text ?? task.read() };
    },
  });
