import { tool } from "ai";
import { z } from "zod";

import type { ModelData } from "@/hooks/ai/use-model-catalog";
import { findAvailableModel } from "@/lib/ai/models/find-model";
import { describeSchedule } from "@/lib/scheduled-agent-schedule";
import {
  createScheduledAgent,
  delayCutoffMinutesToSeconds,
  describeDelayCutoff,
} from "@/lib/scheduled-agents";

export const createCreateScheduledAgentTool = (availableModels: ModelData[]) =>
  tool({
    description: "Create and enable a scheduled agent using a standard five-field cron expression.",
    inputSchema: z.object({
      title: z.string().min(1).describe("A concise, descriptive title."),
      schedule: z.string().min(1).describe("A standard five-field cron expression."),
      prompt: z.string().min(1).describe("The complete prompt sent to the agent on each run."),
      delayCutoffMinutes: z
        .number()
        .int()
        .min(0)
        .nullable()
        .optional()
        .describe(
          "Skip a run if it starts more than this many minutes late, e.g. because the computer was asleep or the app was closed. Use null to never skip late runs. Defaults to 5.",
        ),
      model: z
        .string()
        .min(1)
        .optional()
        .describe(
          "The ID of the model each run uses. Only set this if the user asked for a specific model. Otherwise, leave it out and runs use the model selected for new chats. If you don't know a model's ID, enter its name to get a list of similar IDs.",
        ),
    }),
    execute: async ({ title, schedule, prompt, delayCutoffMinutes, model }) => {
      const agent = await createScheduledAgent(
        title,
        schedule,
        prompt,
        delayCutoffMinutes === undefined
          ? undefined
          : delayCutoffMinutesToSeconds(delayCutoffMinutes),
        model === undefined ? undefined : findAvailableModel(model.trim(), availableModels).id,
      );
      return {
        ...agent,
        scheduleInfo: describeSchedule(agent.schedule),
        delayCutoffInfo: describeDelayCutoff(agent.delayCutoffSeconds),
      };
    },
  });
