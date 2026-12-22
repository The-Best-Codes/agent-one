import { tool } from "ai";
import { getDefaultStore } from "jotai";
import { z } from "zod";

import type { ChatToolsContext } from "@/lib/ai/tools/readChat";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { getLogger } from "@/lib/logger";
import { MAX_MEMORY_CHARS, memoryToText, textToMemory } from "@/lib/memory";
import { getProject, updateProject } from "@/lib/projects";

const logger = getLogger(import.meta.url);

const MAX_PENDING_REWRITES = 50;
const memorySeenByRewrite = new Map<string, string>();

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

function replaceAt(current: string, index: number, oldText: string, newText: string) {
  const before = current.slice(0, index);
  const after = current.slice(index + oldText.length);
  const removesWholeLines =
    !newText && (!before || before.endsWith("\n")) && after.startsWith("\n");
  return before + newText + (removesWholeLines ? after.slice(1) : after);
}

export const createMemoryTool = (context: ChatToolsContext) => {
  const memoryStore = getMemoryStore(context);
  let lastSeen = context.memory ? memoryToText(context.memory) : memoryStore.get();

  const showMemory = () => {
    lastSeen = memoryStore.get();
    return lastSeen.trim()
      ? `Current memory:\n<memory>\n${lastSeen}\n</memory>`
      : "Memory is empty.";
  };

  const applyEdit = (current: string, oldText: string | undefined, newText: string) => {
    if (!oldText) {
      throw new Error("edit needs `oldText`, the exact text to replace. Nothing was changed.");
    }
    const index = current.indexOf(oldText);
    if (index === -1) {
      throw new Error(`\`oldText\` isn't in memory, so nothing was changed. ${showMemory()}`);
    }
    if (current.includes(oldText, index + 1)) {
      throw new Error(
        "`oldText` appears more than once in memory, so nothing was changed. Include more of the text around it.",
      );
    }
    return replaceAt(current, index, oldText, newText);
  };

  return tool({
    description: `Update your memory, plain text that you see in every chat. Use edit to replace part of it, or rewrite to replace all of it. It can be at most ${MAX_MEMORY_CHARS} characters.`,
    inputSchema: memoryOperationSchema,
    onInputAvailable: ({ input, toolCallId }) => {
      if (input.operation !== "rewrite") return;
      memorySeenByRewrite.set(toolCallId, lastSeen);
      if (memorySeenByRewrite.size > MAX_PENDING_REWRITES) {
        const [oldestToolCallId] = memorySeenByRewrite.keys();
        memorySeenByRewrite.delete(oldestToolCallId);
      }
    },
    execute: async ({ operation, oldText, newText }, { toolCallId }) => {
      logger.verbose("Executing memory tool with operation:", operation);

      const current = memoryStore.get();
      const seenByRewrite = memorySeenByRewrite.get(toolCallId);
      memorySeenByRewrite.delete(toolCallId);

      if (operation === "rewrite" && seenByRewrite !== current) {
        throw new Error(
          `Memory may have changed since you last saw it, so nothing was saved. Rewrite it again, keeping what's new. ${showMemory()}`,
        );
      }

      const next = (operation === "edit" ? applyEdit(current, oldText, newText) : newText).trim();

      if (next.length > MAX_MEMORY_CHARS && next.length >= current.length) {
        throw new Error(
          `Nothing was saved, because memory would be ${next.length} characters and the limit is ${MAX_MEMORY_CHARS}. Use rewrite to compact it to the key facts, including the new information, with room to spare. ${showMemory()}`,
        );
      }

      memoryStore.set(next);
      if (operation === "rewrite" || lastSeen === current) lastSeen = memoryStore.get();

      return {
        operation,
        changed: next !== current,
        summary: `Memory is now ${next.length} of ${MAX_MEMORY_CHARS} characters.`,
      };
    },
  });
};
