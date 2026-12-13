import { tool } from "ai";
import { z } from "zod";

export const LOAD_TOOLS_TOOL_NAME = "loadTools";

export const createLoadToolsTool = (
  catalog: { name: string; description?: string }[],
  loaded: Set<string>,
) =>
  tool({
    description: `Load hidden tools by name. Loaded tools become available on the next model step, after this execution finishes. Wait for their tool definitions before calling them.\n\nHidden tools: ${catalog.map((entry) => entry.name).join(", ")}`,
    inputSchema: z.object({ names: z.array(z.string()).min(1) }),
    execute: async ({ names }) => {
      const tools = catalog.filter((entry) => names.includes(entry.name));
      for (const { name } of tools) loaded.add(name);
      const notFound = names.filter((name) => !tools.some((entry) => entry.name === name));
      return notFound.length > 0 ? { tools, notFound } : { tools };
    },
  });
