import { atom, type Atom } from "jotai";
import type { ComponentType } from "react";

import {
  AccountStatus,
  GlobalAgentsFilesControl,
  GlobalSkillsFoldersControl,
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
import { AppUpdates, DebugTools, HelpLinks } from "@/components/settings/help-and-updates";
import { ShortcutList } from "@/components/settings/keyboard-shortcuts";
import { LongChatsControl } from "@/components/settings/long-chats";
import { MemoryControl } from "@/components/settings/memory";
import { AutoModeModelControl } from "@/components/settings/model-controls";
import { NotificationSettingsButton } from "@/components/settings/permissions";
import { Providers, ProvidersIntro } from "@/components/settings/providers/provider-cards";
import { TtsProviders } from "@/components/settings/providers/tts-providers";
import type { SettingsLayout } from "@/components/settings/setting-controls";
import { BUILT_IN_TOOL_GROUPS } from "@/components/settings/tools/tools-metadata";
import { ToolsSettings } from "@/components/settings/tools/tools-settings";
import { ChatSyncStatus } from "@/components/sync/chat-sync-status";
import { PROVIDER_REGISTRY } from "@/lib/ai/providers/registry";
import { SYSTEM_TTS_OPTION, TTS_PROVIDER_OPTIONS } from "@/lib/ai/tts";
import { IS_DICTATION_SUPPORTED } from "@/lib/dictation";
import { updatesManagedExternallyAtom } from "@/lib/jotai/atoms";
import { debugModeEnabledAtom } from "@/lib/jotai/device-atoms";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { chatSyncAvailableAtom } from "@/lib/jotai/sync-atoms";
import { composerShortcutSettings, keyboardShortcutDefinitions } from "@/lib/keyboard-shortcuts";
import { SETTINGS, type SettingKey } from "@/lib/settings/definitions";

const isDictationSupportedAtom = atom(IS_DICTATION_SUPPORTED);

const isDictationEnabledAtom = atom(
  (get) => get(isDictationSupportedAtom) && get(settingAtoms.DICTATION_ENABLED),
);

const updatesAutoInstallableAtom = atom((get) => !get(updatesManagedExternallyAtom));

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
  render?: ComponentType;
  visible?: Atom<boolean>;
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
          { id: "tint-message-bubbles", key: "TINT_MESSAGE_BUBBLES" },
          { id: "group-steps", key: "GROUP_STEPS" },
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
          "model list",
          "refresh models",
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
        items: [
          { id: "completion-notification", key: "NOTIFICATION_SETTING" },
          {
            id: "notification-permissions",
            label: "Notification permissions",
            description:
              "If notifications don't show up, make sure AgentOne is allowed to send them in your system settings.",
            keywords: ["notification", "permission", "system settings", "alert", "privacy"],
            control: NotificationSettingsButton,
          },
        ],
      },
      {
        title: "Dictation",
        visible: isDictationSupportedAtom,
        items: [
          { id: "dictation", key: "DICTATION_ENABLED" },
          {
            id: "dictation-auto-send",
            key: "DICTATION_AUTO_SEND",
            visible: isDictationEnabledAtom,
          },
        ],
      },
      {
        id: "tools",
        title: "Tools",
        description:
          'Choose which built-in tools AgentOne can use and when it asks first. In Auto mode, a model makes the "Ask first" decisions for you.',
        keywords: ["tools", "built-in tools", "approval", "permissions", "ask first", "limits"],
        render: ToolsSettings,
        searchEntries: [
          ...BUILT_IN_TOOL_GROUPS.flatMap((group) => group.tools).map((tool) => ({
            id: `tool-${tool.id}`,
            label: tool.label,
            description: tool.description,
            keywords: ["tool", "built-in", ...tool.keywords],
          })),
          {
            id: "tool-analyze-files",
            label: SETTINGS.FILE_ANALYSIS_MODELS.label ?? "",
            description: SETTINGS.FILE_ANALYSIS_MODELS.description,
            keywords: SETTINGS.FILE_ANALYSIS_MODELS.keywords,
          },
          {
            id: "tool-computer-use",
            label: "Computer use permissions",
            description: "Allow Accessibility and Screen Recording so AgentOne can use other apps.",
            keywords: ["accessibility", "screen recording", "permission", "privacy", "macos"],
          },
          {
            id: "tools",
            label: "Tool limits",
            description: "How much AgentOne reads and runs at once.",
            keywords: ["limits", "timeout", "characters", "results", "pages"],
          },
          {
            id: "tool-scheduled-agents",
            label: "Scheduled Agents page",
            description: "Create, edit, and run your scheduled agents.",
            keywords: ["schedule", "automation", "recurring", "cron", "routine"],
          },
          {
            id: "tools-extensions",
            label: "Extensions",
            description: "Browse Extensions to add more tools and capabilities.",
            keywords: ["mcp", "add tools", "integrations", "plugins", "servers"],
          },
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
          {
            id: "help",
            render: HelpLinks,
            searchEntries: [
              {
                id: "help",
                label: "Help",
                description: "Take the tour, read the docs, ask on Discord, or report a bug.",
                keywords: ["tour", "bug", "report", "discord", "docs", "support"],
              },
            ],
          },
        ],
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
            id: "activate-shortcuts-in-input-fields",
            key: "KEYBOARD_SHORTCUTS_ENABLED_IN_INPUTS",
            label: "Allow Keyboard Shortcuts in Input Fields",
            description:
              "Let shortcuts work while you're typing. You can change this for individual shortcuts in Keyboard Shortcuts.",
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
          {
            id: "confirm-yolo-mode",
            key: "CONFIRM_YOLO_MODE",
            label: "Confirm Before Turning On YOLO Mode",
          },
          {
            id: "commit-attribution",
            key: "COMMIT_ATTRIBUTION",
            label: "Credit AgentOne on Commits",
          },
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
