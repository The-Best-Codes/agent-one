import { IconChevronRight } from "@tabler/icons-react";
import type { ToolUIPart, UIMessage } from "ai";
import { useAtomValue } from "jotai";
import { type ReactNode, useState } from "react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/native/accordion";
import { Spinner } from "@/components/ui/spinner";
import { useChatStatus } from "@/contexts/chat/chat-hooks";
import { backgroundTasksAtom } from "@/lib/ai/background-tasks";
import { settingAtoms } from "@/lib/jotai/settings-atoms";

import { MessagePartDynamicTool } from "./parts/dynamic-tool";
import { getPartKey, groupSteps, isActiveStep, summarizeSteps } from "./steps";
import { MessageToolHandler } from "./tool-handler";
import { SubAgentApprovals } from "./tools/tool-subAgent";
import { ToolTitleOnlyContext } from "./tools/tool-title-context";

function ActiveStepTitle({ part }: { part: UIMessage["parts"][number] }) {
  if (part.type === "reasoning") return "Reasoning";

  return (
    <ToolTitleOnlyContext.Provider value>
      {part.type === "dynamic-tool" ? (
        <MessagePartDynamicTool part={part} />
      ) : (
        <MessageToolHandler part={{ ...part }} />
      )}
    </ToolTitleOnlyContext.Provider>
  );
}

function StepGroup({
  steps,
  isBusy = false,
  children,
}: {
  steps: UIMessage["parts"];
  isBusy?: boolean;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const { status } = useChatStatus();
  const activeStep = steps
    .filter((part) => isActiveStep(part, isBusy && status === "streaming"))
    .at(-1);
  const backgroundTasks = useAtomValue(backgroundTasksAtom);
  const backgroundCount = steps.filter((part) => {
    const task = "toolCallId" in part ? backgroundTasks.get(part.toolCallId) : undefined;
    return task && !task.result;
  }).length;
  const { summary, notes } = summarizeSteps(steps, backgroundCount);

  return (
    <>
      <Accordion
        type="single"
        collapsible
        onValueChange={(value) => setIsOpen(value === "steps")}
        className="w-full min-w-0"
      >
        <AccordionItem value="steps" className="border-0">
          <AccordionTrigger
            icon={
              <IconChevronRight className="size-4 transition-transform duration-200 group-data-[state=open]/steps:rotate-90" />
            }
            className="group/steps w-fit max-w-[min(100%,var(--container-2xl))] items-center justify-start gap-1 p-0 font-bold hover:no-underline *:data-[slot=accordion-icon]:translate-y-0"
          >
            {activeStep && <Spinner />}
            {activeStep ? (
              <span className="min-w-0 truncate">
                <ActiveStepTitle
                  key={"toolCallId" in activeStep ? activeStep.toolCallId : undefined}
                  part={activeStep}
                />
              </span>
            ) : (
              <span className="flex min-w-0" title={summary + notes}>
                <span className="truncate">{summary}</span>
                <span className="shrink-0 whitespace-pre">{notes}</span>
              </span>
            )}
          </AccordionTrigger>
          <AccordionContent className="flex flex-col gap-2 p-0 pt-2 pl-2">
            {children}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
      {!isOpen &&
        steps.map(
          (part) =>
            part.type === "tool-subAgent" && (
              <SubAgentApprovals key={part.toolCallId} part={part as ToolUIPart} />
            ),
        )}
    </>
  );
}

export function MessagePartList({
  message,
  isBusy,
  renderPart,
}: {
  message: UIMessage;
  isBusy?: boolean;
  renderPart: (part: UIMessage["parts"][number], index: number) => ReactNode;
}) {
  const shouldGroupSteps = useAtomValue(settingAtoms.GROUP_STEPS);

  if (!shouldGroupSteps || message.role !== "assistant") return message.parts.map(renderPart);

  return groupSteps(message.parts).map((item) =>
    Array.isArray(item) ? (
      <StepGroup
        key={`group-${getPartKey(message, item[0])}`}
        steps={item.map((index) => message.parts[index])}
        isBusy={isBusy}
      >
        {item.map((index) => renderPart(message.parts[index], index))}
      </StepGroup>
    ) : (
      renderPart(message.parts[item], item)
    ),
  );
}
