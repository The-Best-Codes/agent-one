import { IconTerminal2 } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";
import { useContext } from "react";

import { RunControls } from "@/components/chat/messages/parts/run-controls";
import { useSidePanelChatId } from "@/contexts/side-panel/side-panel-hooks";
import { useCommandRun } from "@/hooks/use-command-run";
import type { ExecuteCommandInput } from "@/lib/ai/tools/executeCommand";
import { formatDurationInWords, truncateText } from "@/lib/intl";
import { openCommandTab } from "@/lib/side-panel";

import { getToolInput } from "./tool-input";
import { ToolSidePanelButton, ToolSidePanelIconButton } from "./tool-side-panel-button";
import { ToolTitleOnlyContext } from "./tool-title-context";
import { ToolBlock, ToolMeta, ToolUI } from "./tool-ui";

export const MessagePartToolExecuteCommand = ({ part }: { part: ToolUIPart }) => {
  const isTitleOnly = useContext(ToolTitleOnlyContext);
  const chatId = useSidePanelChatId();
  const input = getToolInput<ExecuteCommandInput>(part);
  const { command, actionLabel, output, controls, isBackgrounded, isRunning, statusText } =
    useCommandRun(part);

  const shortCommand = truncateText(command, 80);
  const describe = (verb: string) => {
    if (actionLabel) return actionLabel;
    if (!input.command) return `${verb} a command`;
    return (
      <>
        {verb} <code className="text-xs">{shortCommand}</code>
      </>
    );
  };
  const openTab = () => {
    if (chatId) openCommandTab(chatId, part.toolCallId, actionLabel ?? shortCommand);
  };

  const hasStarted =
    part.state === "input-available" ||
    part.state === "output-available" ||
    (part.state === "approval-responded" && part.approval.approved);

  if (hasStarted && !isTitleOnly) {
    const showStatus = statusText !== "Running" && statusText !== "Finished";
    return (
      <div className="flex w-full max-w-3xl items-center gap-1">
        <ToolSidePanelButton
          icon={IconTerminal2}
          isRunning={isRunning}
          title={command}
          disabled={!chatId}
          onClick={openTab}
        >
          {describe(isRunning ? "Running" : "Ran")}
          {showStatus && ` (${isBackgrounded ? "in background" : statusText.toLowerCase()})`}
        </ToolSidePanelButton>
        {controls && <RunControls {...controls} />}
      </div>
    );
  }

  return (
    <div className="flex w-full items-start gap-1">
      <ToolUI
        part={part}
        icon={IconTerminal2}
        ask={input.runInBackground ? "run a command in the background" : "run a command"}
        running={describe("Running")}
        done={describe("Ran")}
        failed={actionLabel ? `${actionLabel} (failed)` : describe("Couldn't run")}
        details={
          input.command && (
            <>
              <ToolBlock isCode>{input.command}</ToolBlock>
              <ToolMeta
                items={[
                  part.state === "approval-requested" && actionLabel,
                  input.timeoutMs && `Stops after ${formatDurationInWords(input.timeoutMs)}`,
                ]}
              />
            </>
          )
        }
      />
      {chatId && part.state === "output-error" && (output.stdout || output.stderr) && (
        <ToolSidePanelIconButton title="Open output in side panel" onClick={openTab} />
      )}
    </div>
  );
};

MessagePartToolExecuteCommand.displayName = "MessagePartToolExecuteCommand";
