import type { SettingKey } from "@/lib/settings/definitions";

export const keyboardShortcutDefinitions = [
  {
    id: "focusMainChatInput",
    label: "Focus composer",
    description: "Move the cursor to the composer.",
    defaultShortcut: "mod+l",
  },
  {
    id: "openSettings",
    label: "Open settings",
    description: "Jump directly to the settings screen.",
    defaultShortcut: "mod+comma",
  },
  {
    id: "newChat",
    label: "New chat",
    description: "Start a new conversation.",
    defaultShortcut: "mod+n",
  },
  {
    id: "focusChatSearch",
    label: "Focus chat search",
    description: "Search your chats from the sidebar.",
    defaultShortcut: "mod+k",
  },
  {
    id: "focusChatSearchCollapsed",
    label: "Open chat search when sidebar is collapsed",
    description: "Open chat search when the sidebar is hidden or compact.",
    defaultShortcut: "mod+k",
  },
  {
    id: "searchSettings",
    label: "Search settings",
    description: "Search settings from the settings screen.",
    defaultShortcut: "mod+k",
  },
  {
    id: "toggleSidebar",
    label: "Toggle sidebar",
    description: "Show or hide the chat sidebar.",
    defaultShortcut: "mod+b",
  },
  {
    id: "toggleSidePanel",
    label: "Toggle side panel",
    description: "Show or hide the side panel in the current chat.",
    defaultShortcut: "mod+alt+b",
  },
  {
    id: "toggleDictation",
    label: "Dictate a message",
    description: "Start or finish dictating in the composer.",
    defaultShortcut: "mod+shift+d",
  },
  {
    id: "stopResponse",
    label: "Stop response",
    description: "Stop the current AI response.",
    defaultShortcut: "shift+esc",
  },
] as const;

export const composerShortcutSettings = [
  { id: "submit-key", key: "SUBMIT_KEY" },
  { id: "interrupt-key", key: "INTERRUPT_KEY" },
] as const satisfies { id: string; key: SettingKey }[];

export type KeyboardShortcutId = (typeof keyboardShortcutDefinitions)[number]["id"];

export interface KeyboardShortcutConfig {
  shortcut: string;
  enabledInInputs?: boolean;
  preventDefault: boolean;
}

export type KeyboardShortcutSettings = Record<KeyboardShortcutId, KeyboardShortcutConfig>;

export const defaultKeyboardShortcuts = Object.fromEntries(
  keyboardShortcutDefinitions.map((shortcut) => [
    shortcut.id,
    {
      shortcut: shortcut.defaultShortcut,
      preventDefault: true,
    },
  ]),
) as KeyboardShortcutSettings;

export const keyboardShortcutRegistry = Object.fromEntries(
  keyboardShortcutDefinitions.map((shortcut) => [shortcut.id, shortcut.defaultShortcut]),
) as Record<KeyboardShortcutId, string>;
