import { IconTool } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { getToolDisplayName } from "@/lib/ai/tools/mcp";
import { formatCount, formatList } from "@/lib/intl";

import { getToolInput } from "./tool-input";
import { ToolMeta, ToolUI } from "./tool-ui";

const MAX_INLINE_NAMES = 3;

interface ToolCatalogOutput {
  tools?: { name: string }[];
  notFound?: string[];
}

export const MessagePartToolToolCatalog = ({ part }: { part: ToolUIPart }) => {
  const input = getToolInput<{ action: "search" | "load"; terms: string[] }>(part);
  const output = part.output as ToolCatalogOutput | undefined;
  const isLoad = input.action === "load";

  const terms = input.terms?.filter(Boolean) ?? [];
  const termList = formatList(
    terms.map((term) => (isLoad ? getToolDisplayName(term) : `"${term}"`)),
  );
  const target = isLoad ? termList || "tools" : `tools${termList && ` matching ${termList}`}`;

  const names = output?.tools?.map((tool) => getToolDisplayName(tool.name)) ?? [];
  const isShort = names.length > 0 && names.length <= MAX_INLINE_NAMES;
  const count = formatCount(names.length, { one: "tool", other: "tools" });
  const notFound = output?.notFound?.length ? formatList(output.notFound) : "";

  return (
    <ToolUI
      part={part}
      icon={IconTool}
      ask={isLoad ? `load ${target}` : `search for ${target}`}
      running={isLoad ? `Loading ${target}` : `Searching for ${target}`}
      done={`${isLoad ? "Loaded" : "Found"} ${isShort ? formatList(names) : count}${notFound && `, couldn't find ${notFound}`}`}
      result={!isShort && names.length > 0 && <ToolMeta items={names} />}
    />
  );
};

MessagePartToolToolCatalog.displayName = "MessagePartToolToolCatalog";
