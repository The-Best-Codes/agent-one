import { IconPencil, IconRestore } from "@tabler/icons-react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useEffect, useMemo, useState } from "react";
import { useRecordHotkeys } from "react-hotkeys-hook";

import { ResetButton, SettingControl } from "@/components/settings/setting-controls";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { recordingShortcutAtom } from "@/lib/jotai/atoms";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import {
  composerShortcutSettings,
  type KeyboardShortcutId,
  keyboardShortcutDefinitions,
} from "@/lib/keyboard-shortcuts";
import { DEFAULT_SETTINGS, SETTINGS, type SettingKey } from "@/lib/settings/definitions";

import { SettingsTarget } from "./settings-target";

function ShortcutEditor({
  id,
  label,
  enabledInInputsDefault,
  open,
  onOpenChange,
}: {
  id: KeyboardShortcutId;
  label: string;
  enabledInInputsDefault: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [shortcuts, setShortcuts] = useAtom(settingAtoms.KEYBOARD_SHORTCUTS);
  const current = shortcuts[id] ?? DEFAULT_SETTINGS.KEYBOARD_SHORTCUTS[id];
  const [shortcut] = useState(current.shortcut);
  const [enabledInInputs, setEnabledInInputs] = useState<boolean | undefined>(
    current.enabledInInputs,
  );
  const [preventDefault, setPreventDefault] = useState(current.preventDefault);
  const [keys, { start, stop, resetKeys, isRecording }] = useRecordHotkeys();

  const setRecordingShortcut = useSetAtom(recordingShortcutAtom);

  useEffect(() => () => stop(), [stop]);

  useEffect(() => {
    setRecordingShortcut(isRecording);
    return () => setRecordingShortcut(false);
  }, [isRecording, setRecordingShortcut]);

  const recordedShortcut = Array.from(keys).join("+");
  const nextShortcut = recordedShortcut || shortcut;

  const conflict = useMemo(() => {
    return keyboardShortcutDefinitions.find((definition) => {
      if (definition.id === id) return false;
      const other = shortcuts[definition.id] ?? DEFAULT_SETTINGS.KEYBOARD_SHORTCUTS[definition.id];
      return other.shortcut === nextShortcut;
    });
  }, [id, nextShortcut, shortcuts]);

  const handleSave = () => {
    stop();
    setShortcuts((currentShortcuts) => ({
      ...currentShortcuts,
      [id]: {
        shortcut: nextShortcut,
        enabledInInputs,
        preventDefault,
      },
    }));
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) stop();
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent showCloseButton={false} onEscapeKeyDown={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Edit shortcut</DialogTitle>
          <DialogDescription>{label}</DialogDescription>
        </DialogHeader>

        <div className="bg-muted/40 flex min-h-24 flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-4">
          <Kbd className="h-auto px-3 py-1 text-sm wrap-anywhere">
            {recordedShortcut || (!isRecording && shortcut) || "Press keys"}
          </Kbd>
          <Button
            variant={isRecording ? "destructive" : "default"}
            onClick={() => {
              if (isRecording) {
                stop();
              } else {
                resetKeys();
                start();
              }
            }}
          >
            {isRecording ? "Stop" : "Record"}
          </Button>
        </div>

        {conflict && (
          <Alert variant="destructive">
            <AlertTitle>Shortcut conflict</AlertTitle>
            <AlertDescription>
              {`This shortcut is also used by ${conflict.label}.`}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <Label>Activate in input fields</Label>
            <Switch
              checked={enabledInInputs ?? enabledInInputsDefault}
              onCheckedChange={setEnabledInInputs}
            />
          </div>
          <div className="flex items-center justify-between gap-4">
            <Label>Prevent default browser behavior</Label>
            <Switch checked={preventDefault} onCheckedChange={setPreventDefault} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant={conflict ? "destructive" : "default"} onClick={handleSave}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ComposerShortcutItem({ id, settingKey }: { id: string; settingKey: SettingKey }) {
  const definition = SETTINGS[settingKey];
  const controlId = `${id}-control`;

  return (
    <SettingsTarget id={`setting-${id}`} className="rounded-none">
      <Item>
        <ItemContent>
          <ItemTitle>
            <Label htmlFor={controlId}>{definition.label}</Label>
          </ItemTitle>
          <ItemDescription>{definition.description}</ItemDescription>
        </ItemContent>
        <ItemActions>
          <SettingControl settingKey={settingKey} id={controlId} />
          <ResetButton settingKey={settingKey} />
        </ItemActions>
      </Item>
    </SettingsTarget>
  );
}

export function ShortcutList() {
  const [shortcuts, setShortcuts] = useAtom(settingAtoms.KEYBOARD_SHORTCUTS);
  const enabledInInputsDefault = useAtomValue(settingAtoms.KEYBOARD_SHORTCUTS_ENABLED_IN_INPUTS);
  const [editingId, setEditingId] = useState<KeyboardShortcutId | null>(null);

  return (
    <>
      <ItemGroup className="bg-card ring-foreground/10 gap-0 overflow-hidden rounded-xl py-1.5 ring-1">
        {composerShortcutSettings.map((setting) => (
          <ComposerShortcutItem key={setting.id} id={setting.id} settingKey={setting.key} />
        ))}
        {keyboardShortcutDefinitions.map((definition) => {
          const config =
            shortcuts[definition.id] ?? DEFAULT_SETTINGS.KEYBOARD_SHORTCUTS[definition.id];
          const defaultConfig = DEFAULT_SETTINGS.KEYBOARD_SHORTCUTS[definition.id];
          const isDefault =
            config.shortcut === defaultConfig.shortcut &&
            config.preventDefault === defaultConfig.preventDefault &&
            config.enabledInInputs === defaultConfig.enabledInInputs;

          return (
            <SettingsTarget
              key={definition.id}
              id={`setting-shortcut-${definition.id}`}
              className="rounded-none"
            >
              <Item>
                <ItemContent>
                  <ItemTitle>{definition.label}</ItemTitle>
                  <ItemDescription>{definition.description}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Kbd>{config.shortcut}</Kbd>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    onClick={() => setEditingId(definition.id)}
                    aria-label={`Edit ${definition.label}`}
                  >
                    <IconPencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={isDefault}
                    onClick={() => {
                      setShortcuts((currentShortcuts) => ({
                        ...currentShortcuts,
                        [definition.id]: defaultConfig,
                      }));
                    }}
                    aria-label={`Reset ${definition.label}`}
                  >
                    <IconRestore />
                  </Button>
                </ItemActions>
              </Item>
            </SettingsTarget>
          );
        })}
      </ItemGroup>

      {editingId && (
        <ShortcutEditor
          id={editingId}
          label={keyboardShortcutDefinitions.find((shortcut) => shortcut.id === editingId)!.label}
          enabledInInputsDefault={enabledInInputsDefault}
          open={Boolean(editingId)}
          onOpenChange={(open) => !open && setEditingId(null)}
        />
      )}
    </>
  );
}
