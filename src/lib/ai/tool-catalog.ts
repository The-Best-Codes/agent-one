import { getToolName, isToolUIPart, type ToolSet, type UIMessage } from "ai";

import { createToolCatalogTool, TOOL_CATALOG_TOOL_NAME } from "@/lib/ai/tools/toolCatalog";

const HIDDEN_UNTIL_LOADED = Symbol("hiddenUntilLoaded");

export function hideUntilLoaded<T extends object>(tool: T): T {
  return { ...tool, [HIDDEN_UNTIL_LOADED]: true };
}

function getToolsLoadedInMessages(messages: UIMessage[]): string[] {
  return messages.flatMap((message) =>
    message.parts.filter(isToolUIPart).flatMap((part) => {
      const name = getToolName(part);
      if (name !== TOOL_CATALOG_TOOL_NAME) return [name];
      if (part.state !== "output-available") return [];
      const found = (part.output as { tools?: { name?: unknown }[] } | undefined)?.tools ?? [];
      return found.flatMap((match) => (typeof match.name === "string" ? [match.name] : []));
    }),
  );
}

export function prepareToolCatalog(
  tools: ToolSet,
  messages: UIMessage[],
): { tools: ToolSet; getActiveTools: () => string[] | undefined; resetLoadedTools: () => void } {
  const hiddenTools = Object.entries(tools).filter(([, tool]) => HIDDEN_UNTIL_LOADED in tool);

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

  return {
    tools: { ...tools, [TOOL_CATALOG_TOOL_NAME]: createToolCatalogTool(catalog, loaded) },
    getActiveTools: () => [
      ...Object.keys(tools).filter((name) => !hiddenNames.has(name) || loaded.has(name)),
      TOOL_CATALOG_TOOL_NAME,
    ],
    resetLoadedTools: () => loaded.clear(),
  };
}
