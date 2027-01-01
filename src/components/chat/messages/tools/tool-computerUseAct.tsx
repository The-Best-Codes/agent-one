import { IconPointer } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import type { ComputerUseActOutput } from "@/lib/ai/tools/computerUseAct";
import { getFileName } from "@/lib/file-icons";
import { includesText, lowercaseFirst } from "@/lib/intl";

import { getToolInput } from "./tool-input";
import { ToolBlock, ToolMeta, ToolUI } from "./tool-ui";

interface ComputerUseActInput {
  app?: string;
  summary?: string;
  action?: string;
  elementIndex?: number;
  x?: number;
  y?: number;
  toX?: number;
  toY?: number;
  text?: string;
  key?: string;
  direction?: string;
  pages?: number;
  clickCount?: number;
  button?: string;
}

const TEXT_ACTIONS = new Set(["typeText", "setValue", "selectText"]);

function describeTarget(input: ComputerUseActInput) {
  if (input.elementIndex !== undefined) return `element ${input.elementIndex}`;
  if (input.x !== undefined && input.y !== undefined) return `point (${input.x}, ${input.y})`;
  return "the window";
}

function describeAction(input: ComputerUseActInput) {
  switch (input.action) {
    case "openApp":
      return `Open ${input.app ?? "an app"}`;
    case "click": {
      const button =
        input.button === "right"
          ? "Right-click"
          : input.button === "middle"
            ? "Middle-click"
            : "Click";
      const times = input.clickCount === 2 ? "Double-" : input.clickCount === 3 ? "Triple-" : "";
      const kind = times ? `${times}${button.toLowerCase()}` : button;
      return `${kind} ${describeTarget(input)}`;
    }
    case "typeText":
      return input.elementIndex !== undefined
        ? `Type into element ${input.elementIndex}`
        : "Type text";
    case "pressKey":
      return `Press ${input.key ?? input.text ?? "a key"}`;
    case "scroll":
      return `Scroll ${input.direction ?? ""} over ${describeTarget(input)}`;
    case "drag":
      return `Drag from (${input.x}, ${input.y}) to (${input.toX}, ${input.toY})`;
    case "setValue":
      return `Set the value of element ${input.elementIndex ?? "?"}`;
    case "selectText":
      return `Select text in element ${input.elementIndex ?? "?"}`;
    case "performAction":
      return `Run "${input.text ?? "an action"}" on element ${input.elementIndex ?? "?"}`;
    default:
      return `Use ${input.app ?? "an app"}`;
  }
}

export const MessagePartToolComputerUseAct = ({ part }: { part: ToolUIPart }) => {
  const input = getToolInput<ComputerUseActInput>(part);
  const output = part.output as ComputerUseActOutput | undefined;

  const exactAction = describeAction(input);
  const action = input.summary?.trim() || exactAction;
  const isAppNamed = !input.app || /^\d+$/.test(input.app) || includesText(action, input.app);
  const summary =
    isAppNamed || input.action === "openApp"
      ? action
      : `${action} in ${getFileName(input.app ?? "")}`;
  const appLabel = /^\d+$/.test(input.app ?? "") ? `process ${input.app}` : input.app;
  const fullAction =
    input.action === "openApp" || !appLabel ? exactAction : `${exactAction} in ${appLabel}`;
  const text = TEXT_ACTIONS.has(input.action ?? "") ? input.text : undefined;

  return (
    <ToolUI
      part={part}
      icon={IconPointer}
      ask={lowercaseFirst(summary)}
      running={summary}
      done={summary}
      details={
        (text || summary !== fullAction) && (
          <>
            <ToolMeta items={[summary !== fullAction && fullAction]} />
            {text && <ToolBlock>{text}</ToolBlock>}
          </>
        )
      }
      result={output?.message && <ToolMeta items={[output.message]} />}
    />
  );
};

MessagePartToolComputerUseAct.displayName = "MessagePartToolComputerUseAct";
