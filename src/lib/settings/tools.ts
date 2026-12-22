import { DEFAULT_SETTINGS } from "@/lib/settings/definitions";
import type { ToolConfigs, ToolId } from "@/lib/settings/types";

export const ALWAYS_ENABLED_TOOLS: ToolId[] = ["dateTime"];

export const APPROVAL_FREE_TOOLS: ToolId[] = [
  "dateTime",
  "getUrlContent",
  "webSearch",
  "memory",
  "viewFile",
  "subAgent",
  "readSettings",
  "listScheduledAgents",
  "searchChats",
  "readChat",
  "getAccountDetails",
];

export const RECOMMENDED_ON_DEMAND_TOOLS: ToolId[] = [
  "browserObserve",
  "browserAct",
  "computerUseObserve",
  "computerUseAct",
  "listScheduledAgents",
  "createScheduledAgent",
  "updateScheduledAgent",
  "deleteScheduledAgent",
  "readSettings",
  "updateSetting",
  "getAccountDetails",
  "sendFeedback",
];

const LEGACY_TOOL_IDS: Partial<Record<ToolId, string[]>> = {
  readSettings: ["listSettings", "getSetting"],
};

export function getMergedEnabledTools(enabledTools: Partial<Record<ToolId, boolean>>) {
  const merged = { ...DEFAULT_SETTINGS.ENABLED_TOOLS, ...enabledTools };
  const saved = enabledTools as Record<string, boolean | undefined>;
  for (const [toolId, legacyIds] of Object.entries(LEGACY_TOOL_IDS)) {
    const legacyValues = legacyIds.map((id) => saved[id]).filter((value) => value !== undefined);
    if (saved[toolId] === undefined && legacyValues.length > 0) {
      merged[toolId as ToolId] = legacyValues.every(Boolean);
    }
  }
  for (const toolId of ALWAYS_ENABLED_TOOLS) merged[toolId] = true;
  return merged;
}

export function getMergedToolConfigs(toolConfigs: Partial<ToolConfigs>): ToolConfigs {
  const merged = Object.fromEntries(
    Object.entries(DEFAULT_SETTINGS.TOOL_CONFIGS).map(([toolId, defaults]) => [
      toolId,
      { ...defaults, ...toolConfigs[toolId as ToolId] },
    ]),
  ) as ToolConfigs;
  for (const toolId of APPROVAL_FREE_TOOLS) merged[toolId].requiresApproval = false;
  return merged;
}
