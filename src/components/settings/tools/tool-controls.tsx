import { useAtom } from "jotai";
import { type ReactNode, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { DEFAULT_SETTINGS } from "@/lib/settings/definitions";
import { getMergedEnabledTools, getMergedToolConfigs } from "@/lib/settings/tools";
import type { ToolId } from "@/lib/settings/types";

interface ToolSwitchProps {
  id?: string;
  toolIds: ToolId[];
  label: string;
  disableWarning?: string;
}

function useDisableConfirm(label: string, warning: string | undefined) {
  const [pending, setPending] = useState<(() => void) | null>(null);

  const confirm = (disable: () => void) => {
    if (warning) setPending(() => disable);
    else disable();
  };

  const dialog: ReactNode = warning ? (
    <AlertDialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{`Turn off "${label}"?`}</AlertDialogTitle>
          <AlertDialogDescription>{warning}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              pending?.();
              setPending(null);
            }}
          >
            Turn off
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ) : null;

  return { confirm, dialog };
}

export function ToolAccessSwitch({ id, toolIds, label, disableWarning }: ToolSwitchProps) {
  const [enabledTools, setEnabledTools] = useAtom(settingAtoms.ENABLED_TOOLS);
  const merged = getMergedEnabledTools(enabledTools);
  const checked = toolIds.every((toolId) => merged[toolId]);
  const { confirm, dialog } = useDisableConfirm(label, disableWarning);

  const setEnabled = (nextEnabled: boolean) =>
    setEnabledTools((prev) => ({
      ...prev,
      ...Object.fromEntries(toolIds.map((toolId) => [toolId, nextEnabled])),
    }));

  return (
    <>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={(nextEnabled) => {
          if (nextEnabled) setEnabled(true);
          else confirm(() => setEnabled(false));
        }}
        aria-label={label}
      />
      {dialog}
    </>
  );
}

const MODE_LABELS = { ask: "Ask first", allow: "Allow", off: "Off" } as const;

type ToolMode = keyof typeof MODE_LABELS;

interface ToolModeSelectProps extends ToolSwitchProps {
  approvalToolIds: ToolId[];
}

export function ToolModeSelect({
  id,
  toolIds,
  approvalToolIds,
  label,
  disableWarning,
}: ToolModeSelectProps) {
  const [enabledTools, setEnabledTools] = useAtom(settingAtoms.ENABLED_TOOLS);
  const [toolConfigs, setToolConfigs] = useAtom(settingAtoms.TOOL_CONFIGS);
  const enabled = toolIds.every((toolId) => getMergedEnabledTools(enabledTools)[toolId]);
  const merged = getMergedToolConfigs(toolConfigs);
  const asks = approvalToolIds.some((toolId) => merged[toolId].requiresApproval);
  const mode: ToolMode = !enabled ? "off" : asks ? "ask" : "allow";
  const { confirm, dialog } = useDisableConfirm(label, disableWarning);

  const setMode = (next: ToolMode) => {
    const nextEnabled = next !== "off";
    setEnabledTools((prev) => ({
      ...prev,
      ...Object.fromEntries(toolIds.map((toolId) => [toolId, nextEnabled])),
    }));
    if (!nextEnabled) return;
    const requiresApproval = next === "ask";
    setToolConfigs((prev) => ({
      ...prev,
      ...Object.fromEntries(
        approvalToolIds.map((toolId) => [
          toolId,
          { ...DEFAULT_SETTINGS.TOOL_CONFIGS[toolId], ...prev[toolId], requiresApproval },
        ]),
      ),
    }));
  };

  return (
    <>
      <Select
        value={mode}
        onValueChange={(next) => {
          if (next === "off") confirm(() => setMode("off"));
          else setMode(next as ToolMode);
        }}
      >
        <SelectTrigger id={id} size="sm" className="w-28" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent
          align="end"
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
        >
          <SelectGroup>
            {(Object.keys(MODE_LABELS) as ToolMode[]).map((value) => (
              <SelectItem key={value} value={value}>
                {MODE_LABELS[value]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {dialog}
    </>
  );
}
