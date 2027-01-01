import { IconBrain } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { formatCount, truncateText } from "@/lib/intl";

import { ToolCodeView } from "./tool-code-view";
import { getToolInput } from "./tool-input";
import { ToolBlock, ToolMeta, ToolUI } from "./tool-ui";

interface MemoryToolInput {
  operation: "add" | "edit" | "rewrite" | "remove" | "replace";
  oldText?: string;
  newText?: string;
}

interface MemoryToolOutput {
  operation: "edit" | "rewrite";
  changed: boolean;
  summary: string;
}

interface LegacyMemoryToolOutput {
  action: "add" | "remove" | "replace";
  added?: string[];
  skipped?: { entry: string; reason: string }[];
  removed?: string[];
  replaced?: boolean;
  oldEntry?: string;
  newEntry?: string;
  summary?: string;
}

const LABELS = {
  update: { ask: "update memory", running: "Updating memory", done: "Updated memory" },
  rewrite: { ask: "rewrite memory", running: "Rewriting memory", done: "Rewrote memory" },
  remove: {
    ask: "remove something from memory",
    running: "Removing from memory",
    done: "Removed from memory",
  },
};

function getLabels({ operation, newText }: Partial<MemoryToolInput>) {
  if (operation === "rewrite") return LABELS.rewrite;
  return operation === "edit" && newText === "" ? LABELS.remove : LABELS.update;
}

function MemoryChange({ input }: { input: Partial<MemoryToolInput> }) {
  const { operation, oldText = "", newText } = input;
  if (newText === undefined) return <ToolBlock isCode>{JSON.stringify(input, null, 2)}</ToolBlock>;
  if (operation === "rewrite") return <ToolBlock>{newText}</ToolBlock>;
  return <ToolCodeView path="memory.md" original={oldText} content={newText} />;
}

function isLegacyOutput(
  output: MemoryToolOutput | LegacyMemoryToolOutput,
): output is LegacyMemoryToolOutput {
  return "action" in output;
}

function formatLegacyOutput(output: LegacyMemoryToolOutput) {
  const details: string[] = [];

  if (output.added?.length) {
    details.push(`Added:
${output.added.map((entry) => `- ${entry}`).join("\n")}`);
  }

  if (output.skipped?.length) {
    details.push(`Skipped:
${output.skipped.map(({ entry, reason }) => `- ${entry} (${reason})`).join("\n")}`);
  }

  if (output.removed?.length) {
    details.push(`Removed:
${output.removed.map((entry) => `- ${entry}`).join("\n")}`);
  }

  if (output.action === "replace") {
    details.push(`Replaced: ${output.replaced ? "yes" : "no"}`);
    if (output.oldEntry) details.push(`Old: ${output.oldEntry}`);
    if (output.newEntry) details.push(`New: ${output.newEntry}`);
  }

  if (output.summary) {
    details.push(output.summary);
  }

  return details.join("\n\n") || "Memory updated.";
}

function getLegacyLabel(output: LegacyMemoryToolOutput) {
  switch (output.action) {
    case "add":
      return output.added?.length
        ? `Saved ${formatCount(output.added.length, { one: "memory entry", other: "memory entries" })}`
        : "Memory unchanged";

    case "remove":
      return output.removed?.length
        ? `Removed ${formatCount(output.removed.length, { one: "memory entry", other: "memory entries" })}`
        : "Memory unchanged";

    case "replace":
      return output.replaced ? "Updated memory entry" : "Memory unchanged";
  }
}

export const MessagePartToolMemory = ({ part }: { part: ToolUIPart }) => {
  const input = getToolInput<MemoryToolInput>(part);
  const output = part.output as MemoryToolOutput | LegacyMemoryToolOutput | undefined;
  const labels = getLabels(input);
  const legacyOutput = output && isLegacyOutput(output) ? output : undefined;

  const changedText = (input.newText || input.oldText)?.replace(/\s+/g, " ").trim();
  const preview = changedText ? `: "${truncateText(changedText, 80)}"` : "";
  const isUnchanged = output && !isLegacyOutput(output) && !output.changed;

  return (
    <ToolUI
      part={part}
      icon={IconBrain}
      ask={labels.ask}
      running={`${labels.running}${preview}`}
      done={
        legacyOutput
          ? getLegacyLabel(legacyOutput)
          : `${isUnchanged ? "Memory unchanged" : labels.done}${preview}`
      }
      failed={`Couldn't ${labels.ask}${preview}`}
      details={!legacyOutput && input.operation && <MemoryChange input={input} />}
      result={
        legacyOutput ? (
          <ToolBlock>{formatLegacyOutput(legacyOutput)}</ToolBlock>
        ) : (
          <ToolMeta items={[output?.summary]} />
        )
      }
    />
  );
};

MessagePartToolMemory.displayName = "MessagePartToolMemory";
