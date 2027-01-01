import type { ToolUIPart } from "ai";

export function getToolInput<T extends object>(part: ToolUIPart): Partial<T> {
  return part.state === "input-streaming" ? {} : ((part.input ?? {}) as Partial<T>);
}

const MAX_TITLE_TEXT_LENGTH = 40;

export function getLongTitleText(part: ToolUIPart, text = "") {
  return part.state !== "approval-requested" && text.length > MAX_TITLE_TEXT_LENGTH ? text : "";
}
