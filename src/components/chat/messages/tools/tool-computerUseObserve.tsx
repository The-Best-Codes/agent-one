import { IconEye } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { Badge } from "@/components/ui/badge";
import type { ComputerUseObserveOutput } from "@/lib/ai/tools/computerUseObserve";
import { formatCount, formatNumber } from "@/lib/intl";

import { getToolInput } from "./tool-input";
import { ToolBlock, ToolList, ToolListItem, ToolMeta, ToolUI } from "./tool-ui";

interface ComputerUseObserveInput {
  view?: "runningApps" | "installedApps" | "app";
  app?: string;
  query?: string;
  includeScreenshot?: boolean;
}

function describeTarget(input: Partial<ComputerUseObserveInput>) {
  switch (input.view) {
    case "runningApps":
      return "your open apps";
    case "installedApps":
      return input.query ? `installed apps matching "${input.query}"` : "your installed apps";
    default:
      return input.app ?? "an app";
  }
}

function ObserveResult({ output }: { output: ComputerUseObserveOutput }) {
  switch (output.kind) {
    case "running":
      return (
        <ToolList>
          {output.apps.map((app) => (
            <ToolListItem
              key={`${app.name}-${app.pid ?? ""}`}
              title={app.name}
              badge={app.needsRestart && <Badge variant="secondary">Needs restart</Badge>}
              description={app.windows.join(" · ")}
            />
          ))}
        </ToolList>
      );
    case "installed": {
      const hiddenCount = output.total - output.apps.length;
      return (
        <ToolMeta
          items={[
            ...output.apps.map((app) => app.name),
            hiddenCount > 0 && `${formatNumber(hiddenCount)} more`,
          ]}
        />
      );
    }
    case "state": {
      const { state } = output;
      return (
        <>
          {state.screenshot && (
            <img
              src={`data:${state.screenshot.mediaType};base64,${state.screenshot.data}`}
              alt={`Screenshot of ${state.app}`}
              className="border-border max-h-80 w-fit max-w-full rounded-md border object-contain"
            />
          )}
          {state.screenshotError && (
            <p className="text-destructive/80 text-xs">{`Screenshot failed: ${state.screenshotError}`}</p>
          )}
          <ToolMeta
            items={[
              state.window && `Window "${state.window}"`,
              `${formatCount(state.elementCount, { one: "element", other: "elements" })}${state.truncated ? " (cut short)" : ""}`,
            ]}
          />
          <ToolBlock isCode>{state.tree}</ToolBlock>
        </>
      );
    }
  }
}

function hasResult(output: ComputerUseObserveOutput) {
  return output.kind === "state" || output.apps.length > 0;
}

function summarize(output: ComputerUseObserveOutput, fallback: string) {
  switch (output.kind) {
    case "running":
      return `Listed ${formatCount(output.apps.length, { one: "open app", other: "open apps" })}`;
    case "installed":
      return output.query
        ? `Found ${formatCount(output.total, { one: "installed app", other: "installed apps" })} matching "${output.query}"`
        : `Listed ${formatCount(output.total, { one: "installed app", other: "installed apps" })}`;
    case "state":
      return `Looked at ${output.state.app || fallback}${output.state.screenshot ? " and took a screenshot" : ""}`;
  }
}

export const MessagePartToolComputerUseObserve = ({ part }: { part: ToolUIPart }) => {
  const input = getToolInput<ComputerUseObserveInput>(part);
  const output = part.output as ComputerUseObserveOutput | undefined;
  const target = describeTarget(input);
  const takesScreenshot = input.view === "app" && input.includeScreenshot;

  return (
    <ToolUI
      part={part}
      icon={IconEye}
      ask={`look at ${target}${takesScreenshot ? " and take a screenshot" : ""}`}
      running={`Looking at ${target}`}
      done={output ? summarize(output, target) : `Looked at ${target}`}
      result={output && hasResult(output) && <ObserveResult output={output} />}
    />
  );
};

MessagePartToolComputerUseObserve.displayName = "MessagePartToolComputerUseObserve";
