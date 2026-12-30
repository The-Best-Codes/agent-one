import type { ComponentType } from "react";

import type { ToolId } from "@/lib/settings/types";

import { FileAnalysisControl } from "./file-analysis-control";

export const TOOL_SETS = {
  memory: ["memory"],
  chatHistory: ["searchChats", "readChat"],
  settings: ["readSettings", "updateSetting"],
  settingsChanges: ["updateSetting"],
  scheduledAgents: [
    "listScheduledAgents",
    "createScheduledAgent",
    "updateScheduledAgent",
    "deleteScheduledAgent",
  ],
  scheduledAgentChanges: ["createScheduledAgent", "updateScheduledAgent", "deleteScheduledAgent"],
  web: ["webSearch", "getUrlContent"],
  readFiles: ["viewFile"],
  changeFiles: ["editFile", "createFile", "deleteFile"],
  commands: ["executeCommand"],
  subAgents: ["subAgent"],
  feedback: ["sendFeedback"],
  accountDetails: ["getAccountDetails"],
  computerUse: ["computerUseObserve", "computerUseAct"],
  browser: ["browserObserve", "browserAct"],
  browserActions: ["browserAct"],
} satisfies Record<string, ToolId[]>;

interface BuiltInToolBase {
  id: string;
  label: string;
  description: string;
  keywords: string[];
  page?: { label: string; to: string };
}

interface ToolWithAccess extends BuiltInToolBase {
  access: ToolId[];
  approval?: ToolId[];
  disableWarning?: string;
  control?: never;
}

interface ToolWithControl extends BuiltInToolBase {
  control: ComponentType<{ id: string; label: string }>;
}

export type BuiltInTool = ToolWithAccess | ToolWithControl;

interface BuiltInToolGroup {
  title: string;
  tools: BuiltInTool[];
}

export const BUILT_IN_TOOL_GROUPS: BuiltInToolGroup[] = [
  {
    title: "Web",
    tools: [
      {
        id: "web",
        label: "Search the web",
        description: "Look things up online and read the pages it finds.",
        keywords: ["internet", "browse", "web search", "online", "url"],
        access: TOOL_SETS.web,
        disableWarning: "AgentOne won't be able to look things up online or read links you share.",
      },
      {
        id: "browser",
        label: "Use the browser",
        description:
          "See, open, and use the tabs in a chat's side panel, including files and sites you're signed in to.",
        keywords: ["browser", "side panel", "tabs", "web page", "click", "form"],
        access: TOOL_SETS.browser,
        disableWarning:
          "AgentOne won't be able to use the browser in the side panel, so it can't work with pages that need clicks, forms, or signing in.",
        approval: TOOL_SETS.browserActions,
      },
    ],
  },
  {
    title: "Files",
    tools: [
      {
        id: "read-files",
        label: "Read files",
        description: "Open and read files on your computer, including your skills.",
        keywords: ["view file", "open file", "skills"],
        access: TOOL_SETS.readFiles,
        disableWarning:
          "AgentOne won't be able to read files or use skills, so most coding and file tasks will stop working.",
      },
      {
        id: "change-files",
        label: "Change files",
        description: "Create, edit, and delete files.",
        keywords: ["edit file", "create file", "delete file", "write"],
        access: TOOL_SETS.changeFiles,
        disableWarning:
          "AgentOne won't be able to create or edit files, so it can only suggest changes for you to make.",
        approval: TOOL_SETS.changeFiles,
      },
      {
        id: "analyze-files",
        label: "Analyze files",
        description:
          "Ask another model about files AgentOne can't read itself, like an image or a PDF.",
        keywords: ["attachments", "images", "video", "audio", "pdf", "vision", "upload"],
        control: FileAnalysisControl,
      },
    ],
  },
  {
    title: "Your Computer",
    tools: [
      {
        id: "commands",
        label: "Run commands",
        description: "Run terminal commands on your computer.",
        keywords: ["terminal", "shell", "execute", "command"],
        access: TOOL_SETS.commands,
        disableWarning:
          "AgentOne won't be able to run commands, so it can't build, test, or install anything for you.",
        approval: TOOL_SETS.commands,
      },
      {
        id: "computer-use",
        label: "Use other apps",
        description: "See what's on screen in other apps, and click, type, and scroll in them.",
        keywords: ["computer use", "apps", "screen", "click", "type"],
        access: TOOL_SETS.computerUse,
        approval: TOOL_SETS.computerUse,
      },
      {
        id: "subagents",
        label: "Use subagents",
        description:
          "Hand focused work to a subagent that uses the same tools, with your current model or another one.",
        keywords: ["subagent", "delegate", "spawn"],
        access: TOOL_SETS.subAgents,
        disableWarning:
          "AgentOne won't be able to hand work to subagents, so big tasks may take longer and fill up the chat faster.",
      },
    ],
  },
  {
    title: "AgentOne",
    tools: [
      {
        id: "memory",
        label: "Store memories",
        description: "Remember things about you across chats, like your preferences or projects.",
        keywords: ["memory", "remember", "personalize"],
        access: TOOL_SETS.memory,
      },
      {
        id: "chat-history",
        label: "Read past chats",
        description: "Search and read your earlier conversations for context.",
        keywords: ["chat history", "recall", "search chats", "read chat", "past"],
        access: TOOL_SETS.chatHistory,
        disableWarning:
          "AgentOne won't be able to read past chats, and long chats may lose earlier context when they're compacted.",
      },
      {
        id: "scheduled-agents",
        label: "Manage scheduled agents",
        description: "View, create, and change your scheduled agents when you ask.",
        keywords: ["scheduled agents", "schedule", "automation", "recurring"],
        access: TOOL_SETS.scheduledAgents,
        page: { label: "Scheduled Agents", to: "/scheduled-agents" },
        disableWarning:
          "AgentOne won't be able to view, create, or change your scheduled agents when you ask.",
        approval: TOOL_SETS.scheduledAgentChanges,
      },
      {
        id: "settings",
        label: "Change settings",
        description: "Look up and change your AgentOne settings when you ask.",
        keywords: ["settings", "configure", "preferences"],
        access: TOOL_SETS.settings,
        approval: TOOL_SETS.settingsChanges,
      },
      {
        id: "account-details",
        label: "Check account details",
        description: "Look up your AgentOne plan, renewal date, and credits when you ask.",
        keywords: ["account", "plan", "credits", "billing", "subscription", "usage"],
        access: TOOL_SETS.accountDetails,
      },
      {
        id: "feedback",
        label: "Report problems",
        description:
          "When something goes wrong, send a short report about it to the AgentOne developers.",
        keywords: ["feedback", "bug", "report", "issue", "telemetry"],
        access: TOOL_SETS.feedback,
        approval: TOOL_SETS.feedback,
      },
    ],
  },
];
