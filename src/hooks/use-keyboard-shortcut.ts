import { useAtomValue } from "jotai";
import { useHotkeys } from "react-hotkeys-hook";

import { recordingShortcutAtom } from "@/lib/jotai/atoms";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import type { KeyboardShortcutId } from "@/lib/keyboard-shortcuts";
import { DEFAULT_SETTINGS } from "@/lib/settings/definitions";

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest("input, textarea, select, [contenteditable='true'], .cm-editor"));
}

export function useKeyboardShortcut(id: KeyboardShortcutId, callback: () => void) {
  const shortcuts = useAtomValue(settingAtoms.KEYBOARD_SHORTCUTS);
  const enabledInInputsDefault = useAtomValue(settingAtoms.KEYBOARD_SHORTCUTS_ENABLED_IN_INPUTS);
  const recordingShortcut = useAtomValue(recordingShortcutAtom);
  const config = shortcuts[id] ?? DEFAULT_SETTINGS.KEYBOARD_SHORTCUTS[id];
  const enableOnFormTags = config.enabledInInputs ?? enabledInInputsDefault;

  useHotkeys(
    config.shortcut,
    (event) => {
      if (event.repeat) return;
      if (!enableOnFormTags && isTypingTarget(event.target)) return;
      callback();
    },
    {
      enabled: Boolean(config.shortcut) && !recordingShortcut,
      enableOnContentEditable: enableOnFormTags,
      enableOnFormTags,
      preventDefault: config.preventDefault,
    },
  );
}
