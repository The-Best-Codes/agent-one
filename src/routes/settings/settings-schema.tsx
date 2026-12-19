import { platform } from "@tauri-apps/plugin-os";
import { atom, type Atom } from "jotai";
import type { ComponentType } from "react";

import {
  AccountStatus,
  GlobalAgentsFilesControl,
  GlobalSkillsFoldersControl,
  HideAgentOneModelsControl,
  MemoryControl,
  SyncControl,
  EncryptedSyncControl,
  ChatSyncControl,
  DeviceNameControl,
} from "@/components/settings/account";
import {
  ColorThemeControl,
  FontControl,
  RoundnessControl,
  ThemeControl,
  TintControl,
} from "@/components/settings/appearance";
import {
  ChatBackgroundEffects,
  ChatBackgroundPicker,
  ChatBackgroundShade,
} from "@/components/settings/chat-background";
import {
  TitleCharacterLimitControl,
  TitleCustomPhrase,
  TitleFallbackMethodControl,
  TitleFallbackPhraseControl,
  TitleMaxOutputTokens,
  TitleMethodControl,
  TitleModelControl,
} from "@/components/settings/chat-titles";
import { FileAnalysisModelsControl } from "@/components/settings/file-analysis";
import {
  AppUpdates,
  DebugTools,
  HelpLinks,
  ModelListUpdates,
} from "@/components/settings/help-and-updates";
import { OtherShortcutsAlert, ShortcutList } from "@/components/settings/keyboard-shortcuts";
import { LongChatsControl } from "@/components/settings/long-chats";
import {
  BuiltInProviders,
  CustomProviders,
  LocalProviders,
  ProvidersIntro,
  TtsProviders,
} from "@/components/settings/providers/provider-cards";
import type { SettingsLayout } from "@/components/settings/setting-controls";
import { AutoModeModelControl } from "@/components/settings/tools/auto-mode-controls";
import { ComputerUsePermissions } from "@/components/settings/tools/computer-use-permissions";
import {
  ComputerUseToolToggle,
  type ToolSettingControlConfig,
  ToolGroupHeading,
  ToolGroupSeparator,
} from "@/components/settings/tools/tool-controls";
import { ScheduledAgentsNote, ToolsIntro } from "@/components/settings/tools/tools-intro";
import { TOOL_SETS, toolsEnabledAtom } from "@/components/settings/tools/tools-metadata";
import { ChatSyncStatus } from "@/components/sync/chat-sync-status";
import { PROVIDER_REGISTRY } from "@/lib/ai/providers/registry";
import { SYSTEM_TTS_OPTION, TTS_PROVIDER_OPTIONS } from "@/lib/ai/tts";
import { isComputerUseSupported } from "@/lib/computer-use";
import { updatesManagedExternallyAtom } from "@/lib/jotai/atoms";
import { debugModeEnabledAtom } from "@/lib/jotai/device-atoms";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { chatSyncAvailableAtom } from "@/lib/jotai/sync-atoms";
import { keyboardShortcutDefinitions } from "@/lib/keyboard-shortcuts";
import type { SettingKey } from "@/lib/settings/definitions";

const computerUseSupportedAtom = atom(() => isComputerUseSupported());

const computerUsePermissionsVisibleAtom = atom(() => platform() === "macos");

const updatesAutoInstallableAtom = atom((get) => !get(updatesManagedExternallyAtom));

const computerUseEnabledAtom = toolsEnabledAtom(TOOL_SETS.computerUse);

const isVirtualizationEnabledAtom = atom(
  (get) => get(settingAtoms.CHAT_VIRTUALIZATION_MODE) !== "off",
);

const titleGenerationAtom = atom((get) => {
  const titleGeneration = get(settingAtoms.TITLE_GENERATION);
  return { ...titleGeneration, fallbackMethod: titleGeneration.fallbackMethod ?? "custom" };
});

const isAiTitleAtom = atom((get) => get(titleGenerationAtom).method === "ai");

const usesTitleLimitAtom = atom((get) => get(titleGenerationAtom).method !== "custom");

const usesCustomPhraseAtom = atom((get) => {
  const { method, fallbackMethod } = get(titleGenerationAtom);
  return method === "custom" || (method === "ai" && fallbackMethod === "custom");
});

const usesFallbackPhraseAtom = atom((get) => {
  const { method, fallbackMethod } = get(titleGenerationAtom);
  return method !== "custom" && (method !== "ai" || fallbackMethod !== "custom");
});

export interface SettingsSearchEntry {
  id: string;
  label: string;
  description?: string;
  keywords?: string[];
}

export interface SettingsItem {
  id: string;
  key?: SettingKey;
  label?: string;
  description?: string;
  keywords?: string[];
  layout?: SettingsLayout;
  control?: ComponentType;
  tool?: ToolSettingControlConfig;
  render?: ComponentType;
  visible?: Atom<boolean>;
  disabled?: Atom<boolean>;
  searchEntries?: SettingsSearchEntry[];
}

export interface SettingsCard {
  title?: string;
  description?: string;
  id?: string;
  keywords?: string[];
  searchDescription?: string;
  size?: "default" | "sm";
  resetKey?: SettingKey;
  visible?: Atom<boolean>;
  items?: SettingsItem[];
  render?: ComponentType;
  searchEntries?: SettingsSearchEntry[];
}

export interface SettingsSection {
  id: string;
  label: string;
  searchPriority?: number;
  intro?: ComponentType;
  introSearchEntries?: Omit<SettingsSearchEntry, "id">[];
  cards: SettingsCard[];
}

export const SETTINGS_SECTIONS: SettingsSection[] = [
  {
    id: "account",
    label: "Account",
    cards: [
      {
        title: "Account & Access",
        items: [
          {
            id: "account",
            label: "Account",
            keywords: ["sign in", "sign out", "log in", "log out", "profile", "dashboard"],
            render: AccountStatus,
            searchEntries: [
              {
                id: "credits-used",
                label: "Monthly credits used",
                keywords: [
                  "plan",
                  "billing",
                  "subscription",
                  "upgrade",
                  "usage",
                  "pro",
                  "quota",
                  "limit",
                  "monthly",
                ],
              },
            ],
          },
          {
            id: "device-name",
            label: "Device name",
            description: "Shown on chats synced from this device.",
            keywords: ["device", "computer", "name", "sync"],
            layout: "responsive",
            control: DeviceNameControl,
            visible: chatSyncAvailableAtom,
          },
          {
            id: "hide-agentone-models",
            label: "Hide AgentOne models",
            description: "Remove AgentOne models from the model selector.",
            layout: "row",
            control: HideAgentOneModelsControl,
          },
          {
            id: "allow-settings-changes",
            label: "Allow AgentOne to change settings",
            description: "AgentOne can look up and change your AgentOne settings when you ask.",
            keywords: ["settings", "tool", "configure", "preferences"],
            tool: { access: TOOL_SETS.settings },
          },
          {
            id: "ask-before-settings-changes",
            label: "Ask before changing settings",
            description:
              "Confirm each change AgentOne wants to make to your settings, unless in Auto mode.",
            keywords: ["settings", "approval", "confirm", "tool"],
            visible: toolsEnabledAtom(TOOL_SETS.settings),
            tool: { approval: TOOL_SETS.settingsChanges },
          },
        ],
      },
      {
        title: "Profile & Instructions",
        items: [
          { id: "your-name", key: "USER_NAME" },
          {
            id: "ai-instructions",
            key: "SYSTEM_PROMPT_APPENDIX",
          },
          {
            id: "global-agents-files",
            label: "Instruction files",
            description:
              "AgentOne follows the instructions in these files in every chat, like AGENTS.md or CLAUDE.md. Projects can use a different list.",
            keywords: ["agents.md", "claude.md", "instructions", "rules", "system prompt", "file"],
            layout: "stacked",
            control: GlobalAgentsFilesControl,
          },
          {
            id: "global-skills-folders",
            label: "Skills",
            description:
              "AgentOne can use the skills in these folders when they help with a task. Projects can use a different list.",
            keywords: ["skills", "skill.md", "agent skills", "folder", "instructions", "scripts"],
            layout: "stacked",
            control: GlobalSkillsFoldersControl,
          },
          { id: "memory", key: "MEMORY", layout: "stacked", control: MemoryControl },
          {
            id: "allow-memory-edits",
            label: "Allow AgentOne to edit memories",
            description: "AgentOne can add, change, and remove memories on its own as you chat.",
            keywords: ["memory", "remember", "tool", "personalize"],
            tool: { access: TOOL_SETS.memory },
          },
          {
            id: "allow-chat-history",
            label: "Allow AgentOne to read past chats",
            description: "AgentOne can search and read your earlier conversations for context.",
            keywords: ["chat history", "recall", "search chats", "read chat", "tool", "past"],
            tool: {
              access: TOOL_SETS.chatHistory,
              options: {
                title: "Past chats",
                description: "How much AgentOne reads when it looks through your past chats.",
              },
            },
          },
        ],
      },
    ],
  },
  {
    id: "sync",
    label: "Sync",
    cards: [
      {
        title: "Settings & Keys",
        items: [
          {
            id: "synchronize-my-settings",
            label: "Synchronize my settings",
            description: "Keep your settings in sync across devices using your AgentOne account.",
            keywords: ["sync", "devices", "cloud", "backup"],
            layout: "row",
            control: SyncControl,
          },
          {
            id: "sync-api-keys",
            label: "Sync keys and providers",
            description: "Encrypted with a passphrase only you know.",
            keywords: ["sync", "api key", "provider", "encrypted", "passphrase", "recovery key"],
            layout: "row",
            control: EncryptedSyncControl,
          },
        ],
      },
      {
        title: "Chats",
        items: [
          {
            id: "sync-chats",
            label: "Sync chats",
            description:
              "Back up your chats and keep them in sync across devices. Sync all chats, or only the ones you turn on from a chat's menu. Requires a Pro plan or higher. Chats in projects aren't synced.",
            keywords: [
              "sync",
              "chats",
              "history",
              "backup",
              "devices",
              "cloud",
              "pro",
              "choose",
              "all",
            ],
            layout: "row",
            control: ChatSyncControl,
          },
          {
            id: "chat-sync-status",
            label: "Chats synced",
            keywords: ["sync", "chats", "upload", "download", "pending", "status"],
            render: ChatSyncStatus,
            visible: chatSyncAvailableAtom,
          },
        ],
      },
    ],
  },
  {
    id: "appearance",
    label: "Appearance",
    cards: [
      {
        title: "General",
        items: [
          {
            id: "theme",
            key: "THEME",
            control: ThemeControl,
          },
          {
            id: "primary-color",
            key: "COLOR_THEME",
            control: ColorThemeControl,
          },
          { id: "tint", key: "UI_TINT", control: TintControl },
          {
            id: "tint-strength",
            key: "UI_TINT_STRENGTH",
            disabled: atom((get) => get(settingAtoms.UI_TINT) === "default"),
          },
          { id: "font", key: "FONT", control: FontControl },
          {
            id: "roundness",
            key: "ROUNDNESS",
            control: RoundnessControl,
          },
          { id: "text-scale", key: "TEXT_SCALE" },
        ],
      },
      {
        title: "Background",
        items: [
          {
            id: "chat-background",
            label: "Background Image",
            description: "Pick a preset or add your own image behind the main chat area.",
            keywords: ["wallpaper", "picture", "photo"],
            render: ChatBackgroundPicker,
          },
          {
            id: "chat-background-effects",
            label: "Background Effects",
            keywords: ["opacity", "blur", "dim", "position", "zoom", "wallpaper"],
            render: ChatBackgroundEffects,
          },
          {
            id: "chat-background-overlay",
            label: "Chat Background Shade",
            description:
              "Places a shade over the background image on chat pages to improve text readability when a chat is open.",
            keywords: ["overlay", "readability", "wallpaper"],
            layout: "stacked",
            control: ChatBackgroundShade,
          },
        ],
      },
    ],
  },
  {
    id: "chats",
    label: "Chats",
    cards: [
      {
        title: "Composer",
        items: [
          { id: "input-style", key: "INPUT_STYLE" },
          { id: "submit-key", key: "SUBMIT_KEY" },
          { id: "interrupt-key", key: "INTERRUPT_KEY" },
          { id: "markdown-highlighting", key: "MARKDOWN_HIGHLIGHTING" },
          { id: "file-mention-completions", key: "FILE_MENTION_COMPLETIONS" },
          { id: "skill-completions", key: "SKILL_COMPLETIONS" },
        ],
      },
      {
        title: "Messages",
        items: [
          { id: "markdown-rendering", key: "MARKDOWN_RENDERING" },
          { id: "remend", key: "REMEND_ENABLED" },
          { id: "message-action-row", key: "SHOW_MESSAGE_ACTION_ROW" },
          { id: "regenerate-on-save", key: "REGENERATE_ON_SAVE" },
          { id: "show-scroll-to-bottom-button", key: "SHOW_CHAT_TO_BOTTOM_BUTTON" },
          { id: "show-message-preview-rail", key: "SHOW_MESSAGE_PREVIEW_RAIL" },
        ],
      },
      {
        title: "Sidebar",
        items: [
          { id: "chat-sort-order", key: "CHAT_SORT" },
          { id: "sidebar-chat-time-grouping", key: "SIDEBAR_CHAT_TIME_GROUPING" },
          { id: "sidebar-project-chat-preview-count", key: "SIDEBAR_PROJECT_CHAT_PREVIEW_COUNT" },
          { id: "chat-status-indicators", key: "SHOW_CHAT_STATUS_INDICATOR" },
          { id: "collapsed-sidebar-layout", key: "COLLAPSED_SIDEBAR_LAYOUT" },
        ],
      },
      {
        title: "Notifications",
        items: [{ id: "completion-notification", key: "NOTIFICATION_SETTING" }],
      },
      {
        id: "attachments",
        title: "Attachments",
        description:
          "The model gets the path of each file you attach. When it needs to know what's in a file it can't read, like an image or a PDF, it can ask another model to analyze it.",
        keywords: ["attachments", "files", "images", "pdf", "upload"],
        items: [
          { id: "file-analysis-enabled", key: "FILE_ANALYSIS_ENABLED" },
          {
            id: "file-analysis-models",
            key: "FILE_ANALYSIS_MODELS",
            layout: "stacked",
            visible: settingAtoms.FILE_ANALYSIS_ENABLED,
            control: FileAnalysisModelsControl,
          },
        ],
      },
      {
        title: "Scheduled Agents",
        description: "Agents that run on their own on a schedule.",
        items: [
          {
            id: "manage-scheduled-agents",
            label: "Scheduled agents",
            description: "Create, edit, and run your scheduled agents.",
            keywords: ["schedule", "cron", "automation", "recurring"],
            render: ScheduledAgentsNote,
          },
          {
            id: "allow-scheduled-agents",
            label: "Allow AgentOne to manage scheduled agents",
            description: "AgentOne can view, create, and change scheduled agents when you ask.",
            keywords: ["schedule", "cron", "automation", "tool"],
            tool: { access: TOOL_SETS.scheduledAgents },
          },
          {
            id: "ask-before-scheduled-agent-changes",
            label: "Ask before changing scheduled agents",
            description:
              "Confirm before AgentOne creates, changes, or deletes a scheduled agent, unless in Auto mode.",
            keywords: ["schedule", "approval", "confirm", "tool"],
            visible: toolsEnabledAtom(TOOL_SETS.scheduledAgents),
            tool: { approval: TOOL_SETS.scheduledAgentChanges },
          },
        ],
      },
      {
        title: "Streaming",
        items: [
          { id: "extract-reasoning", key: "EXTRACT_REASONING_ENABLED" },
          { id: "throttle-value", key: "THROTTLE_VALUE" },
        ],
      },
      {
        title: "Titles",
        resetKey: "TITLE_GENERATION",
        items: [
          {
            id: "generation-method",
            label: "Generation Method",
            description: "How chat titles should be generated.",
            control: TitleMethodControl,
          },
          {
            id: "title-model",
            key: "TITLE_MODEL",
            control: TitleModelControl,
            visible: isAiTitleAtom,
          },
          {
            id: "title-max-output-tokens",
            label: "Max Output Tokens",
            description: "Maximum tokens available for AI title generation.",
            render: TitleMaxOutputTokens,
            visible: isAiTitleAtom,
          },
          {
            id: "title-fallback-method",
            label: "Fallback Method",
            description: "Shown while the AI title is generating and kept if generation fails.",
            control: TitleFallbackMethodControl,
            visible: isAiTitleAtom,
          },
          {
            id: "character-limit",
            label: "Character Limit",
            description: "Maximum characters in generated titles and titles taken from messages.",
            control: TitleCharacterLimitControl,
            visible: usesTitleLimitAtom,
          },
          {
            id: "custom-phrase",
            label: "Custom Phrase",
            description: "The phrase to use as the chat title.",
            render: TitleCustomPhrase,
            visible: usesCustomPhraseAtom,
          },
          {
            id: "fallback-phrase",
            label: "Fallback Phrase",
            description: "Used when the selected message has no text.",
            control: TitleFallbackPhraseControl,
            visible: usesFallbackPhraseAtom,
          },
        ],
      },
    ],
  },
  {
    id: "keyboard-shortcuts",
    label: "Keyboard Shortcuts",
    searchPriority: 0.9,
    cards: [
      {
        items: [
          {
            id: "activate-shortcuts-in-input-fields",
            key: "KEYBOARD_SHORTCUTS_ENABLED_IN_INPUTS",
            layout: "responsive",
          },
          { id: "other-shortcuts", render: OtherShortcutsAlert },
          {
            id: "shortcuts",
            render: ShortcutList,
            searchEntries: keyboardShortcutDefinitions.map((definition) => ({
              id: `shortcut-${definition.id}`,
              label: definition.label,
              description: definition.description,
              keywords: ["keyboard shortcut", "hotkey"],
            })),
          },
        ],
      },
    ],
  },
  {
    id: "performance",
    label: "Performance",
    cards: [
      {
        title: "Rendering Limits",
        items: [
          { id: "max-message-length", key: "MAX_MESSAGE_LENGTH" },
          { id: "max-codeblock-characters", key: "MAX_CODEBLOCK_CHARS" },
          { id: "max-tool-result-characters", key: "MAX_TOOL_RESULT_CHARS" },
        ],
      },
      {
        title: "Long Chats",
        items: [
          {
            id: "virtualize-chat-messages",
            key: "CHAT_VIRTUALIZATION_MODE",
            layout: "row",
            control: LongChatsControl,
          },
          {
            id: "message-count-threshold",
            key: "CHAT_VIRTUALIZATION_THRESHOLD",
            visible: isVirtualizationEnabledAtom,
          },
        ],
      },
      {
        title: "Extensions",
        items: [{ id: "mcp-parallel-load-limit", key: "MCP_PARALLEL_LOAD_LIMIT" }],
      },
    ],
  },
  {
    id: "providers",
    label: "Providers",
    intro: ProvidersIntro,
    cards: [
      {
        id: "built-in-providers",
        title: "Built-in",
        description:
          "Enable built-in providers, set keys and headers, and override model metadata when needed.",
        keywords: ["providers", "api key", "models"],
        size: "sm",
        render: BuiltInProviders,
        searchEntries: PROVIDER_REGISTRY.filter((provider) => provider.id !== "agent-one").map(
          (provider) => ({
            id: "built-in-providers",
            label: provider.label,
            keywords: ["provider", "api key"],
          }),
        ),
      },
      {
        id: "local-providers",
        title: "Self-hosted",
        description:
          "Use providers running on your device or your own network. Their models are found automatically on startup.",
        keywords: [
          "providers",
          "local",
          "self-hosted",
          "offline",
          "aperture",
          "tailscale",
          "lemonade",
          "llama",
          "llama.app",
          "lm studio",
          "mesh llm",
          "ollama",
        ],
        size: "sm",
        render: LocalProviders,
      },
      {
        id: "custom-providers",
        title: "Custom",
        description:
          "Add OpenAI-compatible providers and configure exactly which models they expose.",
        keywords: ["providers", "openai compatible", "base url", "api key"],
        size: "sm",
        render: CustomProviders,
      },
      {
        id: "tts-providers",
        title: "Text-to-Speech",
        description:
          "Choose which voice service reads assistant replies out loud and adjust how it sounds.",
        keywords: ["providers", "tts", "voice", "read aloud", "speech"],
        size: "sm",
        render: TtsProviders,
        searchEntries: [SYSTEM_TTS_OPTION, ...TTS_PROVIDER_OPTIONS].map((provider) => ({
          id: "tts-providers",
          label: `${provider.label} Text-to-Speech`,
          keywords: ["tts", "voice"],
        })),
      },
    ],
  },
  {
    id: "tools",
    label: "Tools",
    searchPriority: 0.8,
    intro: ToolsIntro,
    introSearchEntries: [
      {
        label: "Extensions",
        description: "Browse Extensions to add more tools and capabilities.",
        keywords: ["mcp", "add tools", "integrations", "plugins", "servers"],
      },
    ],
    cards: [
      {
        title: "Configure",
        description: "Approval settings may not apply in Auto mode.",
        items: [
          {
            id: "tools-web",
            render: () => (
              <ToolGroupHeading
                title="Web"
                description="Let AgentOne look things up online, read the pages it finds, and use the browser in the side panel."
                first
              />
            ),
          },
          {
            id: "allow-web-access",
            label: "Allow web access",
            description: "Search the web and read web pages.",
            keywords: ["internet", "browse", "search", "tool", "online"],
            tool: {
              access: TOOL_SETS.web,
              options: {
                title: "Web access",
                description: "Limits for searching the web and reading pages.",
              },
            },
          },
          {
            id: "allow-browser",
            label: "Allow AgentOne to use the browser",
            description:
              "See, open, and use the tabs in a chat's side panel, including sites you're signed in to.",
            keywords: ["browser", "side panel", "tabs", "web page", "click", "form", "tool"],
            tool: { access: TOOL_SETS.browser },
          },
          {
            id: "ask-before-browser-actions",
            label: "Ask before acting in the browser",
            description: "Approve each click, form entry, and script before it runs.",
            keywords: ["browser", "approval", "confirm", "side panel", "tool"],
            visible: toolsEnabledAtom(TOOL_SETS.browser),
            tool: { approval: TOOL_SETS.browserActions },
          },
          {
            id: "tools-files",
            render: () => (
              <ToolGroupHeading
                title="Files"
                description="Read and change files on your computer."
              />
            ),
          },
          {
            id: "allow-read-files",
            label: "Allow AgentOne to read files",
            keywords: ["view file", "open file", "tool"],
            tool: {
              access: TOOL_SETS.readFiles,
              options: {
                title: "Read files",
                description: "How much of a file AgentOne reads at once.",
              },
            },
          },
          {
            id: "allow-change-files",
            label: "Allow AgentOne to change files",
            description: "Create, edit, and delete files.",
            keywords: ["edit file", "create file", "delete file", "write", "tool"],
            tool: { access: TOOL_SETS.changeFiles },
          },
          {
            id: "ask-before-file-changes",
            label: "Ask before changing files",
            keywords: ["approval", "confirm", "tool"],
            visible: toolsEnabledAtom(TOOL_SETS.changeFiles),
            tool: { approval: TOOL_SETS.changeFiles },
          },
          {
            id: "tools-system",
            render: () => (
              <ToolGroupHeading
                title="System"
                description="Reach outside AgentOne by running commands or delegating to subagents."
              />
            ),
          },
          {
            id: "allow-run-commands",
            label: "Allow AgentOne to run commands",
            description: "Run terminal commands on your computer.",
            keywords: ["terminal", "shell", "execute", "command", "tool"],
            tool: {
              access: TOOL_SETS.commands,
              options: {
                title: "Run commands",
                description: "Timeouts and output limits for terminal commands.",
              },
            },
          },
          {
            id: "ask-before-commands",
            label: "Ask before running commands",
            keywords: ["approval", "confirm", "terminal", "tool"],
            visible: toolsEnabledAtom(TOOL_SETS.commands),
            tool: { approval: TOOL_SETS.commands },
          },
          {
            id: "allow-subagents",
            label: "Allow AgentOne to use subagents",
            description:
              "Hand focused work to a subagent that uses your current model and enabled tools.",
            keywords: ["subagent", "delegate", "spawn", "tool"],
            tool: { access: TOOL_SETS.subAgents },
          },
          {
            id: "tools-computer-use",
            visible: computerUseSupportedAtom,
            render: () => (
              <ToolGroupHeading
                title="Computer Use"
                description="Let AgentOne see and use the other apps on your computer, like a person at the keyboard."
              />
            ),
          },
          {
            id: "computer-use-permissions",
            label: "Computer use permissions",
            description: "Allow AgentOne to see and control other apps on your Mac.",
            keywords: ["accessibility", "screen recording", "permission", "privacy"],
            visible: computerUsePermissionsVisibleAtom,
            render: ComputerUsePermissions,
          },
          {
            id: "allow-computer-use",
            label: "Allow AgentOne to use apps",
            description: "See what's on screen in other apps, and click, type, and scroll in them.",
            keywords: ["computer use", "apps", "screen", "click", "type", "tool"],
            layout: "row",
            visible: computerUseSupportedAtom,
            control: ComputerUseToolToggle,
          },
          {
            id: "ask-before-computer-use",
            label: "Ask before using apps",
            keywords: ["computer use", "approval", "confirm", "tool"],
            visible: atom((get) => get(computerUseSupportedAtom) && get(computerUseEnabledAtom)),
            tool: { approval: TOOL_SETS.computerUse },
          },
          { id: "tools-other", render: ToolGroupSeparator },
          {
            id: "allow-feedback",
            label: "Allow AgentOne to report problems",
            description:
              "When something goes wrong, AgentOne can send a short report about it to the AgentOne developers.",
            keywords: ["feedback", "bug", "report", "issue", "telemetry", "tool"],
            tool: { access: TOOL_SETS.feedback },
          },
          {
            id: "ask-before-feedback",
            label: "Ask before reporting problems",
            keywords: ["feedback", "bug", "report", "approval", "confirm", "tool"],
            visible: toolsEnabledAtom(TOOL_SETS.feedback),
            tool: { approval: TOOL_SETS.feedback },
          },
          { id: "confirm-yolo-mode", key: "CONFIRM_YOLO_MODE" },
        ],
      },
      {
        id: "auto-mode",
        title: "Auto Mode",
        description:
          "When a chat's permission mode is set to Auto, a model checks each tool call that would need your approval and decides whether it can run.",
        keywords: [
          "auto mode",
          "classifier",
          "approval",
          "tool approvals",
          "permission mode",
          "tool behavior",
        ],
        items: [
          {
            id: "auto-mode-model",
            key: "AUTO_MODE_MODEL",
            control: AutoModeModelControl,
          },
          { id: "auto-mode-rules", key: "AUTO_MODE_RULES" },
        ],
      },
    ],
  },
  {
    id: "about",
    label: "Help & Updates",
    cards: [
      {
        id: "app-updates",
        title: "App",
        searchDescription: "Check for updates, see your current version, and find what's new.",
        keywords: ["updates", "version", "release notes", "changelog", "download", "install"],
        items: [
          { id: "app-version", render: AppUpdates },
          {
            id: "auto-update",
            key: "AUTO_UPDATE",
            layout: "row",
            visible: updatesAutoInstallableAtom,
          },
        ],
      },
      {
        id: "model-directory",
        title: "Model List",
        searchDescription: "Download the latest model metadata for built-in providers.",
        keywords: ["updates", "models", "refresh", "download"],
        render: ModelListUpdates,
      },
      {
        id: "help",
        title: "Help",
        searchDescription: "Take the tour, report a bug, get help on Discord, or read the docs.",
        keywords: ["bug", "report", "discord", "docs", "support"],
        render: HelpLinks,
      },
      {
        id: "debug",
        title: "Debug",
        searchDescription: "Open internal testing tools and utilities.",
        keywords: ["internal tests"],
        visible: debugModeEnabledAtom,
        render: DebugTools,
      },
    ],
  },
];

export function getCardAnchorId(sectionId: string, card: SettingsCard, index: number) {
  return card.id ? `setting-${card.id}` : `section-${sectionId}-card-${index}`;
}

export interface SettingsTocItem {
  id: string;
  title: string;
  depth: number;
  visible?: Atom<boolean>;
}

export const SETTINGS_TOC: SettingsTocItem[] = SETTINGS_SECTIONS.flatMap((section) => [
  { id: `section-${section.id}`, title: section.label, depth: 2 },
  ...section.cards.flatMap((card, index) =>
    card.title
      ? [
          {
            id: getCardAnchorId(section.id, card, index),
            title: card.title,
            depth: 3,
            visible: card.visible,
          },
        ]
      : [],
  ),
]);
