import { IconUserCircle } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { formatNumber } from "@/lib/intl";

import { ToolUI } from "./tool-ui";

interface GetAccountDetailsOutput {
  signedIn: boolean;
  plan?: string;
  credits?: { remaining: number } | null;
}

function getSummary(output: GetAccountDetailsOutput | undefined) {
  if (!output?.signedIn) return "Checked your plan and credits: not signed in";
  const credits = output.credits ? `, ${formatNumber(output.credits.remaining)} credits left` : "";
  return `Checked your plan and credits: ${output.plan} plan${credits}`;
}

export const MessagePartToolGetAccountDetails = ({ part }: { part: ToolUIPart }) => (
  <ToolUI
    part={part}
    icon={IconUserCircle}
    ask="check your plan and credits"
    running="Checking your plan and credits"
    done={getSummary(part.output as GetAccountDetailsOutput | undefined)}
  />
);

MessagePartToolGetAccountDetails.displayName = "MessagePartToolGetAccountDetails";
