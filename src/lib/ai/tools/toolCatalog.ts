import { tool } from "ai";
import { z } from "zod";

export const TOOL_CATALOG_TOOL_NAME = "toolCatalog";

const MAX_SEARCH_RESULTS = 10;

function tokenize(text: string): string[] {
  return (
    text
      .replace(/([a-z\d])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

export const createToolCatalogTool = (
  catalog: { name: string; description?: string }[],
  loaded: Set<string>,
) => {
  const search = (query: string) => {
    const terms = [...new Set(tokenize(query))];
    return catalog
      .map((entry) => {
        const nameTerms = tokenize(entry.name);
        const descriptionTerms = tokenize(entry.description ?? "");
        const score = terms.reduce(
          (total, term) =>
            total + (nameTerms.includes(term) ? 2 : 0) + (descriptionTerms.includes(term) ? 1 : 0),
          0,
        );
        return { entry, score };
      })
      .filter((match) => match.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_SEARCH_RESULTS)
      .map((match) => match.entry);
  };

  return tool({
    description: `Search for or load hidden tools. Loaded tools, including ones a search finds, become available on the next step.\n\nHidden tools: ${catalog.map((entry) => entry.name).join(", ")}`,
    inputSchema: z.object({
      action: z
        .enum(["search", "load"])
        .describe(
          `"load" loads the tools named in terms. "search" finds and loads up to ${MAX_SEARCH_RESULTS} tools for each term by matching its words in tool names and descriptions.`,
        ),
      terms: z
        .array(z.string().min(1))
        .min(1)
        .describe('Exact tool names for "load", or search keywords for "search"'),
    }),
    execute: async ({ action, terms }) => {
      const found = new Set(action === "search" ? terms.flatMap(search) : []);
      const tools = catalog.filter((entry) =>
        action === "load" ? terms.includes(entry.name) : found.has(entry),
      );
      for (const { name } of tools) loaded.add(name);

      const notFound =
        action === "load"
          ? terms.filter((term) => !tools.some((entry) => entry.name === term))
          : [];
      return notFound.length > 0 ? { tools, notFound } : { tools };
    },
  });
};
