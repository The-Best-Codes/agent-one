import { defaultKeyboardShortcuts, type KeyboardShortcutSettings } from "@/lib/keyboard-shortcuts";

import type {
  FileAnalysisModelSettings,
  ChatBackgroundSettings,
  TitleGenerationSettings,
  ToolConfigs,
  ToolId,
  TtsSettings,
} from "./types";

interface SettingMeta {
  label?: string;
  description?: string;
  keywords?: string[];
  ai?: "read" | "write";
}

const select = <const O extends Record<string, string>>(
  definition: SettingMeta & { default: NoInfer<Extract<keyof O, string>>; options: O },
) => ({ control: "select" as const, ...definition });

const toggle = (definition: SettingMeta & { default: boolean }) => ({
  control: "switch" as const,
  ...definition,
});

const number = (definition: SettingMeta & { default: number; min: number; max: number }) => ({
  control: "number" as const,
  ...definition,
});

const slider = (
  definition: SettingMeta & {
    default: number;
    min: number;
    max: number;
    step: number;
    unit: string;
  },
) => ({ control: "slider" as const, ...definition });

const text = (
  definition: SettingMeta & {
    default: string;
    placeholder: string;
    maxLength?: number;
    multiline?: boolean;
  },
) => ({ control: "text" as const, ...definition });

const data = <T>(definition: SettingMeta & { default: T }) => ({
  control: "data" as const,
  ...definition,
});

const COLOR_OPTIONS = {
  default: "Default",
  amber: "Amber",
  blue: "Blue",
  cyan: "Cyan",
  emerald: "Emerald",
  fuchsia: "Fuchsia",
  green: "Green",
  indigo: "Indigo",
  lime: "Lime",
  orange: "Orange",
  pink: "Pink",
  purple: "Purple",
  red: "Red",
  rose: "Rose",
  sky: "Sky",
  teal: "Teal",
  violet: "Violet",
  yellow: "Yellow",
} as const;

const DEFAULT_TOOL_CONFIGS: ToolConfigs = {
  dateTime: { requiresApproval: false, useUtc: false },
  getUrlContent: { requiresApproval: false, maxUrls: 10, minUrls: 1, defaultMaxLength: 5000 },
  webSearch: {
    requiresApproval: false,
    maxConcurrent: 3,
    defaultMaxResults: 20,
    defaultMaxPages: 2,
  },
  memory: { requiresApproval: false },
  editFile: { requiresApproval: true },
  createFile: { requiresApproval: true },
  deleteFile: { requiresApproval: true },
  viewFile: { requiresApproval: false, defaultMaxChars: 10000 },
  executeCommand: { requiresApproval: true, defaultTimeoutMs: 120000, maxScrollbackChars: 25000 },
  subAgent: { requiresApproval: false },
  readSettings: { requiresApproval: false },
  updateSetting: { requiresApproval: true },
  listScheduledAgents: { requiresApproval: false },
  createScheduledAgent: { requiresApproval: true },
  updateScheduledAgent: { requiresApproval: true },
  deleteScheduledAgent: { requiresApproval: true },
  searchChats: { requiresApproval: false, defaultMaxResults: 10 },
  readChat: { requiresApproval: false, defaultMaxChars: 25000, maxChars: 50000 },
  sendFeedback: { requiresApproval: true },
  getAccountDetails: { requiresApproval: false },
  computerUseObserve: { requiresApproval: true, includeScreenshots: true },
  computerUseAct: { requiresApproval: true },
  browserObserve: { requiresApproval: false, defaultMaxLength: 15000 },
  browserAct: { requiresApproval: true },
};

export const SETTINGS = {
  THEME: select({
    keywords: ["dark mode", "light mode", "appearance", "night mode", "color scheme"],
    ai: "write",
    label: "Theme",
    default: "system",
    options: { system: "System", light: "Light", dark: "Dark" },
  }),
  COLOR_THEME: select({
    keywords: ["accent", "colour", "brand", "highlight", "primary"],
    ai: "write",
    label: "Primary Color",
    description:
      "Controls the accent color used for switches, badges, highlights, and primary actions.",
    default: "sky",
    options: { ...COLOR_OPTIONS, default: "Neutral" },
  }),
  UI_TINT: select({
    keywords: ["colour", "background", "hue", "wash", "surface"],
    ai: "write",
    label: "Tint",
    description:
      "Adds a subtle color wash to surfaces like backgrounds, panels, sidebars, and muted buttons.",
    default: "default",
    options: COLOR_OPTIONS,
  }),
  UI_TINT_STRENGTH: slider({
    keywords: ["intensity", "amount", "saturation", "colour", "hue"],
    ai: "write",
    label: "Tint Strength",
    description: "Choose how light or strong the tint should feel.",
    default: 3,
    min: 1,
    max: 10,
    step: 1,
    unit: "/10",
  }),
  FONT: select({
    keywords: ["typeface", "typography", "font family", "text"],
    ai: "write",
    label: "Font",
    description: "Choose the font for the application.",
    default: "default",
    options: { default: "Default", system: "System", mono: "Mono" },
  }),
  ROUNDNESS: select({
    keywords: ["corners", "radius", "rounded", "border radius", "sharp", "square"],
    ai: "write",
    label: "Roundness",
    description: "Adjust the corner radius of UI elements.",
    default: "md",
    options: { none: "Not Round", sm: "Slightly Round", md: "Round", lg: "Very Round" },
  }),
  TEXT_SCALE: select({
    keywords: ["font size", "zoom", "text size", "bigger", "smaller", "accessibility", "ui scale"],
    ai: "write",
    label: "Text Scale",
    description: "Adjust the text size throughout the application.",
    default: "md",
    options: {
      xs: "Tiny",
      sm: "Small",
      md: "Default",
      lg: "Large",
      xl: "Huge",
      "2xl": "Gigantic",
    },
  }),
  CHAT_BACKGROUND: data<ChatBackgroundSettings>({
    default: {
      preset: "none",
      customUrl: "",
      customUrls: [],
      customThumbnails: {},
      tint: 20,
      blur: 0,
      dim: 12,
      x: 50,
      y: 50,
      zoom: 100,
      backgroundShade: 55,
    },
  }),
  MARKDOWN_HIGHLIGHTING: toggle({
    keywords: ["syntax", "formatting", "editor", "composer", "input", "preview"],
    ai: "write",
    label: "Markdown Highlighting",
    description: "Show markdown formatting styles while typing in the composer.",
    default: true,
  }),
  FILE_MENTION_COMPLETIONS: toggle({
    keywords: ["mention", "@", "autocomplete", "files", "folders", "composer", "input", "editor"],
    ai: "write",
    label: "@ Mention Suggestions",
    description: "Suggest project files and folders when typing @ in the composer.",
    default: true,
  }),
  SKILL_COMPLETIONS: toggle({
    keywords: ["slash", "/", "autocomplete", "skills", "commands", "composer", "input", "editor"],
    ai: "write",
    label: "/ Skill Suggestions",
    description: "Suggest skills when typing / in the composer.",
    default: true,
  }),
  DICTATION_ENABLED: toggle({
    keywords: ["voice", "speech", "microphone", "mic", "talk", "transcribe", "composer", "input"],
    ai: "write",
    label: "Dictate messages",
    description:
      "Show a microphone button in the composer so you can talk instead of type. Your voice stays on this device.",
    default: true,
  }),
  DICTATION_AUTO_SEND: toggle({
    keywords: ["voice", "speech", "microphone", "talk", "hands-free", "auto", "submit", "pause"],
    ai: "write",
    label: "Send when done talking",
    description:
      "When you stop talking for a couple of seconds, finish dictating and send your message.",
    default: false,
  }),
  FILE_ANALYSIS_ENABLED: toggle({
    keywords: ["attachments", "images", "video", "audio", "pdf", "vision", "files", "tool"],
    ai: "write",
    label: "Let AgentOne analyze files",
    description:
      "When AgentOne needs to know what's in a file it can't read itself, like an image or a PDF, it can send the file to another model to analyze it.",
    default: true,
  }),
  FILE_ANALYSIS_MODELS: data<FileAnalysisModelSettings>({
    keywords: ["attachments", "images", "video", "audio", "pdf", "vision", "files", "model"],
    label: "Models for analyzing files",
    description: "Pick a model that can read each type of file.",
    default: {},
  }),
  COLLAPSED_SIDEBAR_LAYOUT: select({
    keywords: [
      "vertical",
      "horizontal",
      "orientation",
      "direction",
      "stack",
      "minimized",
      "icons",
      "buttons",
      "navigation",
    ],
    ai: "write",
    label: "Collapsed Sidebar Layout",
    description: "Choose whether collapsed sidebar buttons are laid out in a row or column.",
    default: "row",
    options: { row: "Row", column: "Column" },
  }),
  CHAT_SORT: select({
    keywords: ["order", "ordering", "arrange", "sidebar", "history", "conversations", "recent"],
    ai: "write",
    label: "Chat Sort Order",
    description:
      "Sort by creation date, your latest sent message, or recent activity such as new replies or changing a chat's settings.",
    default: "updated-at",
    options: {
      "created-at": "Newest chats first",
      "updated-at": "Recently messaged first",
      "active-at": "Recently active first",
    },
  }),
  SIDEBAR_CHAT_TIME_GROUPING: toggle({
    keywords: ["date", "sections", "categorize", "organize", "history", "conversations"],
    ai: "write",
    label: "Group sidebar chats by time",
    description: "Organize chats into time sections such as Recent, Last Week, and monthly groups.",
    default: true,
  }),
  SIDEBAR_PROJECT_CHAT_PREVIEW_COUNT: number({
    keywords: ["projects", "show more", "limit", "chats", "preview", "collapse"],
    ai: "write",
    label: "Chats shown per project",
    description: 'How many chats each sidebar project shows before "Show more".',
    default: 15,
    min: 1,
    max: 1000,
  }),
  MARKDOWN_RENDERING: select({
    keywords: ["formatting", "rich text", "plain text", "raw", "display"],
    ai: "write",
    label: "Markdown Rendering",
    description: "Choose which messages should render markdown formatting.",
    default: "both",
    options: {
      both: "All messages",
      user: "User messages only",
      assistant: "Assistant messages only",
      neither: "No messages",
    },
  }),
  REMEND_ENABLED: toggle({
    keywords: ["remend", "incomplete", "broken formatting", "repair", "markdown"],
    ai: "write",
    label: "Fix Streaming Markdown",
    description: "Automatically fix incomplete formatting in streamed responses.",
    default: true,
  }),
  NOTIFICATION_SETTING: select({
    keywords: ["alert", "notify", "push", "desktop notification", "ping", "sound"],
    ai: "write",
    label: "Agent Notifications",
    description: "Show a notification when AgentOne responds or needs your attention.",
    default: "when-unfocused",
    options: {
      always: "Always",
      "when-unfocused": "When window unfocused",
      "unless-viewing": "Unless viewing the chat",
      never: "Never",
    },
  }),
  TINT_MESSAGE_BUBBLES: toggle({
    keywords: ["colour", "color", "primary", "accent", "user", "chat", "background"],
    ai: "write",
    label: "Tint Message Bubbles",
    description: "Use your primary color for the messages you send.",
    default: true,
  }),
  GROUP_STEPS: toggle({
    keywords: ["tools", "collapse", "combine", "actions", "activity", "compact", "reasoning"],
    ai: "write",
    label: "Group Steps",
    description:
      'Combine steps that happen in a row into one line, like "Edited 4 files, ran 6 commands". Approval requests and interactive extension views always stay visible.',
    default: true,
  }),
  SHOW_MESSAGE_ACTION_ROW: select({
    keywords: ["copy", "edit", "buttons", "toolbar", "hover", "actions", "retry", "time"],
    ai: "write",
    label: "Message Action Row",
    description: "Control when message actions (copy, edit, etc.) and the time are visible.",
    default: "hover",
    options: { hover: "Show on hover", always: "Always show", never: "Never show" },
  }),
  SUBMIT_KEY: select({
    keywords: ["send", "keyboard shortcut", "enter", "newline", "hotkey"],
    ai: "write",
    label: "Send a message",
    description: "Choose which key combination submits your message.",
    default: "enter",
    options: { enter: "Enter", "ctrl-enter": "Ctrl/CMD + Enter" },
  }),
  INTERRUPT_KEY: select({
    keywords: ["stop", "keyboard shortcut", "cancel", "abort", "hotkey"],
    ai: "write",
    label: "Interrupt and send",
    description: "Choose which key combination stops the response and sends your message.",
    default: "ctrl-enter",
    options: {
      enter: "Enter",
      "ctrl-enter": "Ctrl/CMD + Enter",
      "ctrl-shift-enter": "Ctrl/CMD + Shift + Enter",
    },
  }),
  REGENERATE_ON_SAVE: toggle({
    keywords: ["edit", "retry", "rerun", "resend", "automatic"],
    ai: "write",
    label: "Regenerate on Save",
    description: "Automatically regenerate the AI response when you save an edited message.",
    default: true,
  }),
  SHOW_CHAT_TO_BOTTOM_BUTTON: toggle({
    keywords: ["jump", "scroll", "down", "latest", "arrow"],
    ai: "write",
    label: "Scroll to Bottom Button",
    description: "Show a button to quickly scroll to the bottom of the chat.",
    default: true,
  }),
  SHOW_MESSAGE_PREVIEW_RAIL: toggle({
    keywords: ["minimap", "scrollbar", "outline", "jump", "overview", "sidebar"],
    ai: "write",
    label: "Message Navigation Rail",
    description:
      "Show message previews and navigation on the left side of chats. Always hidden on narrow screens.",
    default: true,
  }),
  SHOW_CHAT_STATUS_INDICATOR: toggle({
    keywords: ["unread", "badge", "dot", "loading", "spinner", "error"],
    ai: "write",
    label: "Chat Status Indicators",
    description: "Show status icons in the sidebar for loading, error, and unread chats.",
    default: true,
  }),
  EXTRACT_REASONING_ENABLED: toggle({
    keywords: ["thinking", "think tags", "chain of thought", "reasoning", "deepseek"],
    ai: "write",
    label: "Extract Reasoning from Think Tags",
    description:
      "Automatically extract <think> tag content from model responses and display it as a collapsible reasoning section. Does not apply to past messages or non-reasoning models.",
    default: false,
  }),
  THROTTLE_VALUE: slider({
    keywords: ["speed", "streaming", "refresh rate", "update interval", "performance", "lag"],
    label: "Throttle",
    description: "Control how often streaming messages update the interface.",
    default: 100,
    min: 50,
    max: 1000,
    step: 10,
    unit: "ms",
  }),
  TITLE_GENERATION: data<TitleGenerationSettings>({
    default: {
      method: "ai",
      fallbackMethod: "first-user-message",
      characterLimit: 50,
      maxOutputTokens: 10240,
      customPhrase: "New chat",
      fallbackPhrase: "New chat",
    },
  }),
  TITLE_MODEL: data<string>({
    keywords: ["titles", "chat titles", "title generation", "model", "rename"],
    label: "Title model",
    description: "The model used to generate chat titles. Reset to use the chat's own model.",
    default: "",
  }),
  TTS: data<TtsSettings>({
    default: {
      provider: "",
      splitting: { mode: "sentence", maxChunkLength: 400, prefetchCount: 2 },
      openai: { model: "gpt-4o-mini-tts", voice: "alloy", speed: 1, instructions: "" },
      elevenlabs: {
        model: "eleven_v4",
        voice: "21m00Tcm4TlvDq8ikWAM",
        speed: 1,
        languageCode: "",
        stability: 0.5,
        similarityBoost: 0.75,
        style: 0,
        useSpeakerBoost: false,
        applyTextNormalization: "auto",
      },
      google: { model: "gemini-3.8-flash-tts", voice: "Kore", speed: 1, instructions: "" },
      system: { voice: "", rate: 1, pitch: 1 },
    },
  }),
  MAX_MESSAGE_LENGTH: number({
    keywords: ["performance", "long messages", "limit", "lag", "size"],
    ai: "write",
    label: "Max Message Length",
    description: "Maximum characters before activating performance mode for that message.",
    default: 50000,
    min: 1000,
    max: 1000000,
  }),
  MAX_CODEBLOCK_CHARS: number({
    keywords: ["performance", "code", "syntax highlighting", "limit", "lag"],
    ai: "write",
    label: "Max Codeblock Characters",
    description: "Maximum characters in code blocks before switching to plain text rendering.",
    default: 10000,
    min: 1000,
    max: 1000000,
  }),
  MAX_TOOL_RESULT_CHARS: number({
    keywords: ["performance", "tool output", "limit", "lag"],
    ai: "write",
    label: "Max Tool Result Length",
    description:
      "Maximum characters in tool results before showing them in a simpler, faster view.",
    default: 15000,
    min: 1000,
    max: 1000000,
  }),
  CHAT_VIRTUALIZATION_MODE: select({
    keywords: ["performance", "lag", "long chats", "lazy loading", "speed", "virtualization"],
    ai: "write",
    label: "Speed Up Long Chats",
    description:
      "Only draw the messages you can see, so long chats stay fast. Chats look and work the same.",
    default: "threshold",
    options: { off: "Off", threshold: "On" },
  }),
  CHAT_VIRTUALIZATION_THRESHOLD: number({
    keywords: ["performance", "virtualization", "long chats", "limit"],
    ai: "write",
    label: "Minimum Messages",
    description: "Only speed up chats that have at least this many messages.",
    default: 20,
    min: 1,
    max: 100000,
  }),
  MCP_PARALLEL_LOAD_LIMIT: number({
    keywords: ["extensions", "concurrency", "servers", "startup", "performance", "mcp"],
    ai: "write",
    label: "Extensions Loaded at Once",
    description: "How many extensions AgentOne starts at the same time.",
    default: 8,
    min: 1,
    max: 64,
  }),
  USER_NAME: text({
    keywords: ["nickname", "profile", "call me", "display name", "personalization"],
    label: "Your Name",
    description: "AgentOne will use this name to address you.",
    default: "",
    placeholder: "Enter your name",
  }),
  SYSTEM_PROMPT_APPENDIX: text({
    keywords: [
      "system prompt",
      "custom instructions",
      "personality",
      "behavior",
      "persona",
      "rules",
    ],
    label: "Custom Instructions",
    description: "Tell AgentOne how you'd like it to respond. Applies to every chat.",
    default: "",
    placeholder: "e.g., Always use British English. Be concise and technical.",
    maxLength: 2000,
    multiline: true,
  }),
  MEMORY: data<string[]>({ default: [] }),
  KEYBOARD_SHORTCUTS_ENABLED_IN_INPUTS: toggle({
    keywords: ["hotkeys", "keyboard shortcuts", "keybindings", "typing", "text field"],
    ai: "write",
    label: "Activate shortcuts in input fields",
    description:
      "This is the default behavior. You can change it for individual shortcuts in the shortcut editor.",
    default: true,
  }),
  KEYBOARD_SHORTCUTS: data<KeyboardShortcutSettings>({ default: defaultKeyboardShortcuts }),
  ENABLED_TOOLS: data<Record<ToolId, boolean>>({
    default: Object.fromEntries(
      Object.keys(DEFAULT_TOOL_CONFIGS).map((toolId) => [toolId, true]),
    ) as Record<ToolId, boolean>,
  }),
  TOOL_CONFIGS: data<ToolConfigs>({ default: DEFAULT_TOOL_CONFIGS }),
  CONFIRM_YOLO_MODE: toggle({
    keywords: [
      "yolo",
      "auto-run",
      "approval",
      "warning",
      "confirmation",
      "tool approvals",
      "permission mode",
      "tool behavior",
    ],
    label: "Confirm before turning on YOLO mode",
    description:
      "Show a warning before switching the permission mode to YOLO, which runs tools without asking for your approval.",
    default: true,
  }),
  COMMIT_ATTRIBUTION: toggle({
    keywords: ["git", "github", "commit", "co-author", "co-authored-by", "attribution", "credit"],
    label: "Credit AgentOne on commits",
    description: "Add AgentOne as a co-author on Git commits it makes for you.",
    default: true,
    ai: "write",
  }),
  AUTO_UPDATE: toggle({
    keywords: ["updates", "auto update", "download", "install", "version"],
    label: "Automatically download and install updates",
    description: "Download new versions in the background and let you know when one is ready.",
    default: true,
  }),
  AUTO_MODE_MODEL: data<string>({
    keywords: [
      "auto mode",
      "classifier",
      "approval",
      "model",
      "tool approvals",
      "permission mode",
      "tool behavior",
    ],
    label: "Auto mode model",
    description:
      "The model that decides whether a tool call can run in auto mode. Leave empty to use the chat's own model.",
    default: "",
  }),
  AUTO_MODE_RULES: text({
    keywords: [
      "auto mode",
      "classifier",
      "approval",
      "rules",
      "allow",
      "block",
      "tool approvals",
      "permission mode",
      "tool behavior",
    ],
    label: "Auto mode rules",
    description:
      "Extra rules for auto mode, like actions it should always allow or always block. These are added to the built-in rules.",
    default: "",
    placeholder: "e.g., Installing npm packages is fine. Never push to git.",
    maxLength: 2000,
    multiline: true,
  }),
};

export type SettingKey = keyof typeof SETTINGS;
export type SettingDefinition = (typeof SETTINGS)[SettingKey];
export type SettingValue<K extends SettingKey> = (typeof SETTINGS)[K]["default"];
export type Settings = { [K in SettingKey]: SettingValue<K> };

export const SETTING_KEYS = Object.keys(SETTINGS) as SettingKey[];

export const DEFAULT_SETTINGS = Object.fromEntries(
  SETTING_KEYS.map((key) => [key, SETTINGS[key].default]),
) as Settings;
