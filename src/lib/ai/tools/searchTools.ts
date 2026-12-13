import { getToolName, isToolUIPart, tool, type ToolSet, type UIMessage } from "ai";
import { z } from "zod";

import { createLoadToolsTool, LOAD_TOOLS_TOOL_NAME } from "@/lib/ai/tools/loadTools";

export const TOOL_SEARCH_TOOL_NAME = "searchTools";

const MAX_RESULTS = 10;
const HIDDEN_UNTIL_SEARCHED = Symbol("hiddenUntilSearched");

export function hideUntilSearched<T extends object>(tool: T): T {
  return { ...tool, [HIDDEN_UNTIL_SEARCHED]: true };
}

function tokenize(text: string): string[] {
  return (
    text
      .replace(/([a-z\d])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

function getToolsLoadedInMessages(messages: UIMessage[]): string[] {
  return messages.flatMap((message) =>
    message.parts.filter(isToolUIPart).flatMap((part) => {
      const name = getToolName(part);
      if (name !== TOOL_SEARCH_TOOL_NAME && name !== LOAD_TOOLS_TOOL_NAME) return [name];
      if (part.state !== "output-available") return [];
      const found = (part.output as { tools?: { name?: unknown }[] } | undefined)?.tools ?? [];
      return found.flatMap((match) => (typeof match.name === "string" ? [match.name] : []));
    }),
  );
}

export function prepareToolSearch(
  tools: ToolSet,
  messages: UIMessage[],
): { tools: ToolSet; getActiveTools: () => string[] | undefined; resetLoadedTools: () => void } {
  const hiddenTools = Object.entries(tools).filter(([, tool]) => HIDDEN_UNTIL_SEARCHED in tool);

  if (hiddenTools.length === 0) {
    return { tools, getActiveTools: () => undefined, resetLoadedTools: () => {} };
  }

  const hiddenNames = new Set(hiddenTools.map(([name]) => name));
  const loaded = new Set(
    getToolsLoadedInMessages(messages).filter((name) => hiddenNames.has(name)),
  );
  const catalog = hiddenTools.map(([name, tool]) =>
    typeof tool.description === "string" ? { name, description: tool.description } : { name },
  );

  const searchTool = tool({
    description: `Search for tools by keywords in their names and descriptions. Returns up to ${MAX_RESULTS} matching tools. Matches become available on the next model step, after this execution finishes. Wait for their tool definitions before calling the discovered tools. If no tools match, try different keywords.`,
    inputSchema: z.object({ query: z.string().min(1) }),
    execute: async ({ query }) => {
      const terms = [...new Set(tokenize(query))];
      const matches = catalog
        .map((entry) => {
          const nameTerms = tokenize(entry.name);
          const descriptionTerms = tokenize(entry.description ?? "");
          const score = terms.reduce(
            (total, term) =>
              total +
              (nameTerms.includes(term) ? 2 : 0) +
              (descriptionTerms.includes(term) ? 1 : 0),
            0,
          );
          return { entry, score };
        })
        .filter((match) => match.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_RESULTS)
        .map((match) => match.entry);

      for (const { name } of matches) loaded.add(name);
      return { tools: matches };
    },
  });

  return {
    tools: {
      ...tools,
      [TOOL_SEARCH_TOOL_NAME]: searchTool,
      [LOAD_TOOLS_TOOL_NAME]: createLoadToolsTool(catalog, loaded),
    },
    getActiveTools: () => [
      ...Object.keys(tools).filter((name) => !hiddenNames.has(name) || loaded.has(name)),
      TOOL_SEARCH_TOOL_NAME,
      LOAD_TOOLS_TOOL_NAME,
    ],
    resetLoadedTools: () => loaded.clear(),
  };
}
