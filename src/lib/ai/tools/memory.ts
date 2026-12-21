import { tool } from "ai";
import { getDefaultStore } from "jotai";
import { z } from "zod";

import type { ChatToolsContext } from "@/lib/ai/tools/readChat";
import { formatNumber } from "@/lib/intl";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { getLogger } from "@/lib/logger";
import { MAX_MEMORY_CHARS, memoryToText, textToMemory } from "@/lib/memory";
import { getProject, updateProject } from "@/lib/projects";

const logger = getLogger(import.meta.url);

const memoryOperationSchema = z.object({
  operation: z.enum(["edit", "rewrite"]),
  oldText: z
    .string()
    .optional()
    .describe("Used only by edit: the exact text in memory to replace. It must appear only once."),
  newText: z
    .string()
    .describe("For edit, the text that replaces `oldText`. For rewrite, the whole new memory."),
});

function getMemoryStore(context: ChatToolsContext) {
  const projectId = context.project?.separateMemory ? context.project.id : undefined;
  const store = getDefaultStore();
  return {
    get: () =>
      memoryToText(
        projectId ? (getProject(projectId)?.memory ?? []) : store.get(settingAtoms.MEMORY),
      ),
    set: (text: string) => {
      const memory = textToMemory(text);
      if (projectId) {
        updateProject(projectId, { memory });
      } else {
        store.set(settingAtoms.MEMORY, memory);
      }
    },
  };
}

function describeMemory(text: string) {
  return text.trim() ? `Current memory:\n<memory>\n${text}\n</memory>` : "Memory is empty.";
}

function replaceOnce(current: string, oldText: string | undefined, newText: string) {
  if (!oldText) {
    throw new Error("edit needs `oldText`, the exact text to replace. Nothing was changed.");
  }
  const index = current.indexOf(oldText);
  if (index === -1) {
    throw new Error(
      `\`oldText\` isn't in memory, so nothing was changed. ${describeMemory(current)}`,
    );
  }
  if (current.includes(oldText, index + 1)) {
    throw new Error(
      "`oldText` appears more than once in memory, so nothing was changed. Include more of the text around it.",
    );
  }
  return current.slice(0, index) + newText + current.slice(index + oldText.length);
}

export const createMemoryTool = (context: ChatToolsContext) => {
  const memoryStore = getMemoryStore(context);
  let lastSeen = memoryStore.get();

  return tool({
    description: `Update your memory, plain text that you see in every chat. Use edit to replace part of it, or rewrite to replace all of it. It can be at most ${formatNumber(MAX_MEMORY_CHARS)} characters.`,
    inputSchema: memoryOperationSchema,
    execute: async ({ operation, oldText, newText }) => {
      logger.verbose("Executing memory tool with operation:", operation);

      const current = memoryStore.get();
      const changedElsewhere = current !== lastSeen;
      lastSeen = current;

      if (operation === "rewrite" && changedElsewhere) {
        throw new Error(
          `Memory was changed somewhere else since you last saw it, so nothing was saved. Rewrite it again, keeping what's new. ${describeMemory(current)}`,
        );
      }

      const next = (operation === "edit" ? replaceOnce(current, oldText, newText) : newText).trim();

      if (next.length > MAX_MEMORY_CHARS && next.length >= current.length) {
        throw new Error(
          `Nothing was saved, because memory would be ${formatNumber(next.length)} characters and the limit is ${formatNumber(MAX_MEMORY_CHARS)}. Use rewrite to compact it to the key facts, including the new information, with room to spare. ${describeMemory(current)}`,
        );
      }

      memoryStore.set(next);
      lastSeen = memoryStore.get();

      return {
        operation,
        changed: next !== current,
        summary: `Memory is now ${formatNumber(next.length)} of ${formatNumber(MAX_MEMORY_CHARS)} characters.`,
      };
    },
  });
};
