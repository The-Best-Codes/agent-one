import { getToolName, isToolUIPart, toolSearch, type ToolSet, type UIMessage } from "ai";

export const TOOL_SEARCH_TOOL_NAME = "searchTools";

export const createToolSearchTool = () => toolSearch({ maxResults: 10 });

export function loadToolsUsedInMessages(tools: ToolSet, messages: UIMessage[]): ToolSet {
  const usedToolNames = new Set(
    messages.flatMap((message) =>
      message.parts.filter(isToolUIPart).map((part) => getToolName(part)),
    ),
  );

  return Object.fromEntries(
    Object.entries(tools).map(([name, tool]) => [
      name,
      tool.deferLoading && usedToolNames.has(name) ? { ...tool, deferLoading: false } : tool,
    ]),
  );
}
