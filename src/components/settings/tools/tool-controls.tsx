import { IconSettings } from "@tabler/icons-react";
import { useAtom } from "jotai";
import { useState } from "react";

import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useComputerUsePermissions } from "@/hooks/use-computer-use-permissions";
import { formatList } from "@/lib/intl";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { DEFAULT_SETTINGS } from "@/lib/settings/definitions";
import { getMergedEnabledTools, getMergedToolConfigs } from "@/lib/settings/tools";
import type { ToolId } from "@/lib/settings/types";
import { cn } from "@/lib/utils";

import { ToolSettingsDialog } from "./tool-settings-dialog";
import { TOOL_SETS } from "./tools-metadata";

interface ToolSwitchProps {
  toolIds: ToolId[];
  label: string;
  disabledReason?: string | null;
}

function ToolAccessSwitch({ toolIds, label, disabledReason }: ToolSwitchProps) {
  const [enabledTools, setEnabledTools] = useAtom(settingAtoms.ENABLED_TOOLS);
  const merged = getMergedEnabledTools(enabledTools);
  const checked = toolIds.every((toolId) => merged[toolId]);

  const toggle = (
    <Switch
      checked={checked}
      disabled={!!disabledReason}
      onCheckedChange={(nextEnabled) => {
        setEnabledTools((prev) => ({
          ...prev,
          ...Object.fromEntries(toolIds.map((toolId) => [toolId, nextEnabled])),
        }));
      }}
      aria-label={label}
    />
  );

  if (!disabledReason) return toggle;

  return (
    <AdaptiveTooltip>
      <AdaptiveTooltipTrigger asChild>
        <span>{toggle}</span>
      </AdaptiveTooltipTrigger>
      <AdaptiveTooltipContent>{disabledReason}</AdaptiveTooltipContent>
    </AdaptiveTooltip>
  );
}

function ToolApprovalSwitch({ toolIds, label }: ToolSwitchProps) {
  const [toolConfigs, setToolConfigs] = useAtom(settingAtoms.TOOL_CONFIGS);
  const merged = getMergedToolConfigs(toolConfigs);
  const checked = toolIds.some((toolId) => merged[toolId].requiresApproval);

  return (
    <Switch
      checked={checked}
      onCheckedChange={(requiresApproval) => {
        setToolConfigs((prev) => ({
          ...prev,
          ...Object.fromEntries(
            toolIds.map((toolId) => [
              toolId,
              { ...DEFAULT_SETTINGS.TOOL_CONFIGS[toolId], ...prev[toolId], requiresApproval },
            ]),
          ),
        }));
      }}
      aria-label={label}
    />
  );
}

interface ToolOptionsButtonProps {
  toolIds: ToolId[];
  title: string;
  description: string;
}

function ToolOptionsButton({ toolIds, title, description }: ToolOptionsButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="outline"
        size="icon-sm"
        onClick={() => setOpen(true)}
        aria-label={`${title} options`}
      >
        <IconSettings />
      </Button>
      <ToolSettingsDialog
        title={title}
        description={description}
        toolIds={toolIds}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

export type ToolSettingControlConfig =
  | { access: ToolId[]; options?: { title: string; description: string } }
  | { approval: ToolId[] };

export function ToolSettingControl({
  tool,
  label,
}: {
  tool: ToolSettingControlConfig;
  label: string;
}) {
  if ("approval" in tool) return <ToolApprovalSwitch toolIds={tool.approval} label={label} />;

  return (
    <>
      {tool.options && (
        <ToolOptionsButton
          toolIds={tool.access}
          title={tool.options.title}
          description={tool.options.description}
        />
      )}
      <ToolAccessSwitch toolIds={tool.access} label={label} />
    </>
  );
}

const PERMISSION_NAMES = { accessibility: "Accessibility", screenRecording: "Screen Recording" };

function useMissingComputerUsePermissionsReason() {
  const { permissions } = useComputerUsePermissions();
  if (!permissions) return null;
  const missing = (Object.keys(PERMISSION_NAMES) as (keyof typeof PERMISSION_NAMES)[])
    .filter((permission) => !permissions[permission])
    .map((permission) => PERMISSION_NAMES[permission]);
  if (missing.length === 0) return null;
  return `Allow ${formatList(missing)} in Chats > Computer Use first.`;
}

export function ComputerUseToolToggle() {
  const disabledReason = useMissingComputerUsePermissionsReason();
  return (
    <ToolAccessSwitch
      toolIds={TOOL_SETS.computerUse}
      label="Allow AgentOne to use apps"
      disabledReason={disabledReason}
    />
  );
}

interface ToolGroupHeadingProps {
  title: string;
  description: string;
  first?: boolean;
}

export function ToolGroupHeading({ title, description, first }: ToolGroupHeadingProps) {
  return (
    <div className={cn("flex flex-col gap-1", !first && "border-t pt-6")}>
      <h3 className="text-base font-medium">{title}</h3>
      <p className="text-muted-foreground text-sm">{description}</p>
    </div>
  );
}

export function ToolGroupSeparator() {
  return <div className="border-t" />;
}
