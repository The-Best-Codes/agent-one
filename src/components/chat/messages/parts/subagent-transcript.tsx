import type { UIMessage } from "ai";

import { MessageToolHandler } from "@/components/chat/messages/tool-handler";

import { MessagePartDynamicTool } from "./dynamic-tool";
import { MessagePartFallback } from "./fallback";
import { MessagePartFile } from "./file";
import { MessagePartReasoning } from "./reasoning";
import { MessagePartStepStart } from "./step-start";
import { MessagePartText } from "./text";

export function SubagentTranscript({ message, isBusy }: { message: UIMessage; isBusy: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      {message.parts.map((part, index) => {
        const key =
          "toolCallId" in part && part.toolCallId ? part.toolCallId : `${message.id}-${index}`;

        switch (part.type) {
          case "text":
            return (
              <MessagePartText
                key={key}
                id={message.id}
                text={part.text}
                messageRole={message.role}
                isBusy={isBusy && part.state === "streaming"}
              />
            );
          case "reasoning":
            return (
              <MessagePartReasoning
                key={key}
                id={message.id}
                text={part.text}
                isBusy={isBusy && part.state === "streaming"}
              />
            );
          case "step-start":
            return <MessagePartStepStart key={key} />;
          case "file":
            return <MessagePartFile key={key} file={part} />;
          case "custom":
            return null;
          case "dynamic-tool":
            return <MessagePartDynamicTool key={key} part={part} />;
          default:
            if (part.type.startsWith("tool-")) {
              return <MessageToolHandler key={key} part={{ ...part }} />;
            }

            return <MessagePartFallback key={key} {...part} />;
        }
      })}
    </div>
  );
}
