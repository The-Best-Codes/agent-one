import { platform } from "@tauri-apps/plugin-os";
import { atom, type Atom } from "jotai";
import type { ComponentType } from "react";

import {
  AccountStatus,
  GlobalAgentsFilesControl,
  GlobalSkillsFoldersControl,
  MemoryControl,
  SyncControl,
  EncryptedSyncControl,
  ChatSyncControl,
  DeviceNameControl,
} from "@/components/settings/account";
import { CustomizeAppearance } from "@/components/settings/appearance";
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
import { ShortcutList } from "@/components/settings/keyboard-shortcuts";
import { LongChatsControl } from "@/components/settings/long-chats";
import { Providers, ProvidersIntro } from "@/components/settings/providers/provider-cards";
import { TtsProviders } from "@/components/settings/providers/tts-providers";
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
import { composerShortcutSettings, keyboardShortcutDefinitions } from "@/lib/keyboard-shortcuts";
import { SETTINGS, type SettingKey } from "@/lib/settings/definitions";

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

const SELF_HOSTED_PROVIDER_SEARCH_ENTRIES = [
  { label: "Aperture", keywords: ["tailscale"] },
  { label: "Lemonade", keywords: [] },
  { label: "Llama", keywords: ["llama.app", "llama.cpp"] },
  { label: "LM Studio", keywords: [] },
  { label: "Mesh LLM", keywords: [] },
  { label: "Ollama", keywords: [] },
].map((provider) => ({
  id: "providers",
  label: provider.label,
  keywords: ["provider", "self-hosted", "local", ...provider.keywords],
}));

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
  plain?: boolean;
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
        ],
      },
      {
        id: "sync",
        title: "Sync",
        keywords: ["sync", "devices", "cloud", "backup"],
        items: [
          {
            id: "synchronize-my-settings",
            label: "Settings",
            description: "Keep your settings the same across devices.",
            keywords: ["sync", "devices", "cloud", "backup", "synchronize"],
            layout: "row",
            control: SyncControl,
          },
          {
            id: "sync-chats",
            label: "Chats",
            description:
              "Back up your chats and keep them in sync. Sync all chats, or only the ones you turn on from a chat's menu. Requires a Pro plan or higher. Chats in projects aren't synced.",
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
          {
            id: "sync-api-keys",
            label: "API keys and providers",
            description:
              "Encrypted with a passphrase only you know. Self-hosted providers stay on each device.",
            keywords: [
              "sync",
              "api key",
              "provider",
              "encrypted",
              "passphrase",
              "recovery key",
              "self-hosted",
            ],
            layout: "row",
            control: EncryptedSyncControl,
          },
        ],
      },
      {
        id: "personalization",
        title: "Personalization",
        keywords: ["profile", "personalize", "about me"],
        items: [
          { id: "your-name", key: "USER_NAME" },
          { id: "ai-instructions", key: "SYSTEM_PROMPT_APPENDIX" },
          {
            id: "memory",
            label: "Allow AgentOne to store memories",
            description:
              "AgentOne can remember things about you across chats, like your preferences, goals, or ongoing projects.",
            keywords: ["memory", "remember", "tool", "personalize", "edit memory"],
            layout: "row",
            control: MemoryControl,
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
        items: [
          {
            id: "customize-appearance",
            label: "Customize how AgentOne looks",
            keywords: ["appearance", "customize", "preview", "look", "style", "personalize"],
            render: CustomizeAppearance,
            searchEntries: (
              [
                "THEME",
                "COLOR_THEME",
                "UI_TINT",
                "UI_TINT_STRENGTH",
                "FONT",
                "TEXT_SCALE",
                "ROUNDNESS",
              ] as const
            )
              .map((key) => ({
                id: "customize-appearance",
                label: SETTINGS[key].label ?? "",
                description: SETTINGS[key].description,
                keywords: SETTINGS[key].keywords,
              }))
              .concat({
                id: "customize-appearance",
                label: "Background Image",
                description: "Pick a preset or add your own image behind the main chat area.",
                keywords: ["wallpaper", "picture", "photo", "opacity", "blur", "dim", "shade"],
              }),
          },
        ],
      },
      {
        title: "Chat",
        items: [
          { id: "message-action-row", key: "SHOW_MESSAGE_ACTION_ROW" },
          { id: "show-message-preview-rail", key: "SHOW_MESSAGE_PREVIEW_RAIL" },
          { id: "show-scroll-to-bottom-button", key: "SHOW_CHAT_TO_BOTTOM_BUTTON" },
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
    ],
  },
  {
    id: "providers",
    label: "Providers",
    intro: ProvidersIntro,
    cards: [
      {
        id: "providers",
        searchDescription:
          "Set up the services AgentOne gets models from, including apps on your own device and any OpenAI-compatible provider.",
        keywords: [
          "providers",
          "api key",
          "models",
          "built-in",
          "local",
          "self-hosted",
          "offline",
          "custom",
          "openai compatible",
          "base url",
        ],
        size: "sm",
        render: Providers,
        searchEntries: [
          ...PROVIDER_REGISTRY.filter((provider) => provider.id !== "agent-one").map(
            (provider) => ({
              id: "providers",
              label: provider.label,
              keywords: ["provider", "api key"],
            }),
          ),
          ...SELF_HOSTED_PROVIDER_SEARCH_ENTRIES,
        ],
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
    id: "chats",
    label: "Chats",
    cards: [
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
    ],
  },
  {
    id: "keyboard-shortcuts",
    label: "Keyboard Shortcuts",
    searchPriority: 0.9,
    cards: [
      {
        plain: true,
        items: [
          {
            id: "shortcuts",
            render: ShortcutList,
            searchEntries: [
              ...composerShortcutSettings.map(({ id, key }) => ({
                id,
                label: SETTINGS[key].label ?? "",
                description: SETTINGS[key].description,
                keywords: SETTINGS[key].keywords,
              })),
              ...keyboardShortcutDefinitions.map((definition) => ({
                id: `shortcut-${definition.id}`,
                label: definition.label,
                description: definition.description,
                keywords: ["keyboard shortcut", "hotkey"],
              })),
            ],
          },
        ],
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
    id: "developer",
    label: "Developer",
    cards: [
      {
        id: "agent-instructions",
        title: "Instructions & Skills",
        description: "Projects can use their own lists instead.",
        items: [
          {
            id: "global-agents-files",
            label: "Instruction files",
            description:
              "AgentOne follows the instructions in these files in every chat, like AGENTS.md or CLAUDE.md.",
            keywords: ["agents.md", "claude.md", "instructions", "rules", "system prompt", "file"],
            layout: "stacked",
            control: GlobalAgentsFilesControl,
          },
          {
            id: "global-skills-folders",
            label: "Skills",
            description: "AgentOne can use the skills in these folders when they help with a task.",
            keywords: ["skills", "skill.md", "agent skills", "folder", "instructions", "scripts"],
            layout: "stacked",
            control: GlobalSkillsFoldersControl,
          },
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
  {
    id: "advanced",
    label: "Advanced",
    cards: [
      {
        items: [
          {
            id: "file-mention-completions",
            key: "FILE_MENTION_COMPLETIONS",
            label: "Suggest Files When Typing @",
          },
          {
            id: "skill-completions",
            key: "SKILL_COMPLETIONS",
            label: "Suggest Skills When Typing /",
          },
          {
            id: "regenerate-on-save",
            key: "REGENERATE_ON_SAVE",
            label: "Regenerate Reply After Editing a Message",
          },
          {
            id: "generation-method",
            key: "TITLE_GENERATION",
            label: "Chat Titles",
            description: "How chat titles should be generated.",
            keywords: ["titles", "chat titles", "rename"],
            control: TitleMethodControl,
          },
          {
            id: "title-model",
            key: "TITLE_MODEL",
            label: "Chat Title Model",
            control: TitleModelControl,
            visible: isAiTitleAtom,
          },
          {
            id: "title-max-output-tokens",
            label: "Chat Title Max Output Tokens",
            description: "Maximum tokens available for AI title generation.",
            keywords: ["titles", "chat titles"],
            render: TitleMaxOutputTokens,
            visible: isAiTitleAtom,
          },
          {
            id: "title-fallback-method",
            label: "Placeholder Chat Title",
            description: "Shown while the AI title is generating and kept if generation fails.",
            keywords: ["titles", "chat titles"],
            control: TitleFallbackMethodControl,
            visible: isAiTitleAtom,
          },
          {
            id: "character-limit",
            label: "Chat Title Length Limit",
            description: "Maximum characters in generated titles and titles taken from messages.",
            keywords: ["titles", "chat titles"],
            control: TitleCharacterLimitControl,
            visible: usesTitleLimitAtom,
          },
          {
            id: "custom-phrase",
            label: "Custom Chat Title",
            description: "The phrase to use as the chat title.",
            keywords: ["titles", "chat titles"],
            render: TitleCustomPhrase,
            visible: usesCustomPhraseAtom,
          },
          {
            id: "fallback-phrase",
            label: "Chat Title for Empty Messages",
            description: "Used when the selected message has no text.",
            keywords: ["titles", "chat titles"],
            control: TitleFallbackPhraseControl,
            visible: usesFallbackPhraseAtom,
          },
          {
            id: "extract-reasoning",
            key: "EXTRACT_REASONING_ENABLED",
            label: "Show Reasoning from Think Tags",
          },
          { id: "throttle-value", key: "THROTTLE_VALUE", label: "Streaming Update Interval" },
          { id: "markdown-rendering", key: "MARKDOWN_RENDERING" },
          {
            id: "markdown-highlighting",
            key: "MARKDOWN_HIGHLIGHTING",
            label: "Markdown Highlighting in Composer",
          },
          { id: "remend", key: "REMEND_ENABLED" },
          {
            id: "max-message-length",
            key: "MAX_MESSAGE_LENGTH",
            label: "Max Rendered Message Length",
          },
          {
            id: "max-codeblock-characters",
            key: "MAX_CODEBLOCK_CHARS",
            label: "Max Rendered Code Block Length",
          },
          {
            id: "max-tool-result-characters",
            key: "MAX_TOOL_RESULT_CHARS",
            label: "Max Rendered Tool Result Length",
          },
          {
            id: "virtualize-chat-messages",
            key: "CHAT_VIRTUALIZATION_MODE",
            layout: "row",
            control: LongChatsControl,
          },
          {
            id: "message-count-threshold",
            key: "CHAT_VIRTUALIZATION_THRESHOLD",
            label: "Messages Before Speeding Up a Chat",
            visible: isVirtualizationEnabledAtom,
          },
          { id: "mcp-parallel-load-limit", key: "MCP_PARALLEL_LOAD_LIMIT" },
        ],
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
