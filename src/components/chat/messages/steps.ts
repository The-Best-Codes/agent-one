import { type DynamicToolUIPart, isToolUIPart, type ToolUIPart, type UIMessage } from "ai";

import { getBackgroundNotice } from "@/lib/ai/background-tasks";
import { MCP_SERVER_ID_METADATA_KEY } from "@/lib/ai/tools/mcp";
import { TOOL_CANCELLED_BY_USER_SYMBOL } from "@/lib/constants";
import { formatCount, formatNumber, selectPlural } from "@/lib/intl";

type MessagePart = UIMessage["parts"][number];
type ToolPart = ToolUIPart | DynamicToolUIPart;
type StepLabel = { one: string; other: string };

interface StepInput {
  filePath?: string;
  path?: string;
  urls?: string[];
  action?: string;
}

interface StepOutput {
  isError?: boolean;
  error?: string;
  exitCode?: number | null;
  signal?: number | null;
  timedOut?: boolean;
  stopped?: boolean;
  skipped?: boolean;
  changed?: boolean;
  status?: string;
  results?: unknown;
}

const same = (label: string): StepLabel => ({ one: label, other: label });

const LABELS = {
  editFile: { one: "edited # file", other: "edited # files" },
  createFile: { one: "created # file", other: "created # files" },
  deleteFile: { one: "deleted # file", other: "deleted # files" },
  executeCommand: { one: "ran # command", other: "ran # commands" },
  subAgent: { one: "ran # subagent", other: "ran # subagents" },
  viewFile: { one: "viewed # file", other: "viewed # files" },
  analyzeFile: { one: "analyzed # file", other: "analyzed # files" },
  webSearch: { one: "searched the web", other: "searched the web # times" },
  getUrlContent: { one: "browsed # website", other: "browsed # websites" },
  memory: same("updated memory"),
  checkMemory: same("checked memory"),
  dateTime: same("checked the date and time"),
  settings: same("looked at your settings"),
  updateSetting: { one: "changed # setting", other: "changed # settings" },
  listScheduledAgents: same("looked at your scheduled agents"),
  createScheduledAgent: { one: "created # scheduled agent", other: "created # scheduled agents" },
  updateScheduledAgent: { one: "updated # scheduled agent", other: "updated # scheduled agents" },
  deleteScheduledAgent: { one: "deleted # scheduled agent", other: "deleted # scheduled agents" },
  searchChats: same("searched your chats"),
  readChat: { one: "read # chat", other: "read # chats" },
  sendFeedback: { one: "reported a problem", other: "reported # problems" },
  computer: same("used your computer"),
  browser: same("used the browser"),
  getAccountDetails: same("checked your plan and credits"),
  checkTasks: same("checked background tasks"),
  stopTask: { one: "stopped # background task", other: "stopped # background tasks" },
  finishedTask: { one: "finished # background task", other: "finished # background tasks" },
  listSkills: same("looked for skills"),
  toolCatalog: same("looked for tools"),
  tool: { one: "used # tool", other: "used # tools" },
} satisfies Record<string, StepLabel>;

type StepKind = keyof typeof LABELS;

const STEP_KINDS = Object.keys(LABELS) as StepKind[];
const MAX_SUMMARY_KINDS = 3;

const SHARED_KINDS: Record<string, StepKind> = {
  readSettings: "settings",
  listSettings: "settings",
  getSetting: "settings",
  computerUseObserve: "computer",
  computerUseAct: "computer",
  browserObserve: "browser",
  browserAct: "browser",
};

export function getPartKey(message: UIMessage, index: number) {
  const part = message.parts[index];
  return "toolCallId" in part && part.toolCallId ? part.toolCallId : `${message.id}-${index}`;
}

function isHiddenPart(part: MessagePart) {
  switch (part.type) {
    case "step-start":
    case "custom":
    case "tool-describeNextTool":
      return true;
    case "text":
      return !part.text.trim();
    case "steering-message":
      return !part.parts.some(getBackgroundNotice);
    default:
      return false;
  }
}

function hasExtensionView(part: ToolPart) {
  const metadata = part.type === "dynamic-tool" ? part.toolMetadata : undefined;
  const app = metadata?.app as { resourceUri?: unknown } | null | undefined;
  return !!metadata?.[MCP_SERVER_ID_METADATA_KEY] && typeof app?.resourceUri === "string";
}

function isStep(part: MessagePart) {
  if (part.type === "reasoning" || part.type === "steering-message") return true;
  if (!isToolUIPart(part) || hasExtensionView(part)) return false;
  return part.state !== "approval-requested" || !!part.approval.isAutomatic;
}

export function groupSteps(parts: MessagePart[]) {
  const items: (number | number[])[] = [];
  let steps: number[] = [];

  const flush = () => {
    const actionCount = steps.filter((index) => parts[index].type !== "reasoning").length;
    if (actionCount > 1) items.push(steps);
    else items.push(...steps);
    steps = [];
  };

  parts.forEach((part, index) => {
    if (isHiddenPart(part)) return;
    if (isStep(part)) {
      steps.push(index);
      return;
    }
    flush();
    items.push(index);
  });
  flush();

  return items;
}

export function isActiveStep(part: MessagePart, isBusy: boolean) {
  if (part.type === "reasoning") return isBusy && part.state === "streaming";
  if (!isToolUIPart(part)) return false;
  switch (part.state) {
    case "input-streaming":
    case "input-available":
    case "approval-requested":
      return true;
    case "approval-responded":
      return part.approval.approved;
    case "output-available":
      return part.preliminary === true;
    default:
      return false;
  }
}

function getOutcome(part: ToolPart) {
  if (part.state === "output-denied") return "denied";
  if (part.state === "approval-responded" && !part.approval.approved) return "denied";
  if (part.state === "output-error") {
    return part.errorText === TOOL_CANCELLED_BY_USER_SYMBOL ? "cancelled" : "failed";
  }
  if (part.state !== "output-available") return undefined;

  const output = (part.output ?? {}) as StepOutput;
  switch (part.type) {
    case "dynamic-tool":
      return output.isError ? "failed" : undefined;
    case "tool-executeCommand":
      if (output.skipped) return "skipped";
      if (output.stopped) return "stopped";
      return output.exitCode || output.signal || output.timedOut || output.error
        ? "failed"
        : undefined;
    case "tool-subAgent":
      if (output.stopped) return "stopped";
      return output.error ? "failed" : undefined;
    case "tool-getUrlContent":
      return Array.isArray(output.results) && output.results.some((result) => result?.error)
        ? "failed"
        : undefined;
    default:
      return undefined;
  }
}

function describeStep(part: ToolPart): { kind: StepKind; targets: string[] } {
  const input = (part.input ?? {}) as StepInput;
  const output = (part.output ?? {}) as StepOutput;
  if (part.type === "dynamic-tool") return { kind: "tool", targets: [part.toolName] };

  const name = part.type.slice("tool-".length);
  if (name === "backgroundTasks") {
    return {
      kind: input.action === "stop" && output.status !== "finished" ? "stopTask" : "checkTasks",
      targets: [part.toolCallId],
    };
  }

  if (name === "memory" && output.changed === false) {
    return { kind: "checkMemory", targets: [part.toolCallId] };
  }

  const kind = SHARED_KINDS[name] ?? (Object.hasOwn(LABELS, name) ? (name as StepKind) : "tool");
  if (kind === "tool") return { kind, targets: [name] };
  if (kind === "getUrlContent" && Array.isArray(input.urls) && input.urls.length > 0)
    return { kind, targets: input.urls };
  const path = kind === "analyzeFile" ? input.path : input.filePath;
  return { kind, targets: [path || part.toolCallId] };
}

export function summarizeSteps(steps: MessagePart[], backgroundCount: number) {
  const actions = new Map<StepKind, { count: number; targets: Set<string> }>();
  const outcomes = { failed: 0, denied: 0, cancelled: 0, skipped: 0, stopped: 0 };

  const addAction = (kind: StepKind, targets: string[]) => {
    const action = actions.get(kind) ?? { count: 0, targets: new Set() };
    action.count++;
    targets.forEach((target) => action.targets.add(target));
    actions.set(kind, action);
  };

  for (const part of steps) {
    if (part.type === "steering-message") {
      addAction("finishedTask", [part.id]);
    } else if (isToolUIPart(part)) {
      const outcome = getOutcome(part);
      if (part.state === "output-available" && outcome !== "skipped") {
        const { kind, targets } = describeStep(part);
        addAction(kind, targets);
      }
      if (outcome) outcomes[outcome]++;
    }
  }

  const kinds = STEP_KINDS.filter((kind) => actions.has(kind));
  const labels = kinds.slice(0, MAX_SUMMARY_KINDS).map((kind) => {
    const size = actions.get(kind)?.targets.size ?? 0;
    return selectPlural(size, LABELS[kind]).replace("#", formatNumber(size));
  });
  const moreCount = kinds
    .slice(MAX_SUMMARY_KINDS)
    .reduce((total, kind) => total + (actions.get(kind)?.count ?? 0), 0);
  if (moreCount > 0) {
    labels.push(`and ${formatCount(moreCount, { one: "more action", other: "more actions" })}`);
  }

  const summary = labels.join(", ");
  const notes = Object.entries({ "in background": backgroundCount, ...outcomes })
    .filter(([, count]) => count > 0)
    .map(([note, count]) => `${formatNumber(count)} ${note}`)
    .join(", ");

  return {
    summary: summary.charAt(0).toUpperCase() + summary.slice(1),
    notes: summary && notes ? `, ${notes}` : notes,
  };
}
