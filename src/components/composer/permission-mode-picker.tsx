import {
  IconChevronDown,
  IconHandStop,
  IconListCheck,
  IconSettings,
  IconShieldCheck,
  IconShieldOff,
  IconToolsOff,
  type TablerIcon,
} from "@tabler/icons-react";
import { useAtom } from "jotai";
import { useState } from "react";
import { Link } from "react-router";

import { YoloModeDialog } from "@/components/composer/yolo-mode-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useModel, useUpdateModelConfig } from "@/contexts/model/model-hooks";
import { getToolBehavior, type ToolBehavior } from "@/hooks/ai/use-model-catalog";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { cn } from "@/lib/utils";

const PERMISSION_MODES: {
  value: ToolBehavior;
  label: string;
  description: string;
  icon: TablerIcon;
  recommended?: boolean;
}[] = [
  {
    value: "auto",
    label: "Auto",
    description: "Runs what it judges safe, blocks risky tools, asks when unsure",
    icon: IconShieldCheck,
    recommended: true,
  },
  {
    value: "default",
    label: "Per-tool approval",
    description: "Asks only for tools set to need approval",
    icon: IconListCheck,
  },
  {
    value: "ask",
    label: "Always ask",
    description: "Asks before running every tool",
    icon: IconHandStop,
  },
  {
    value: "yolo",
    label: "YOLO",
    description: "Runs every tool without asking. Use with caution",
    icon: IconShieldOff,
  },
  {
    value: "disable",
    label: "No tools",
    description: "Doesn't give the model any tools",
    icon: IconToolsOff,
  },
];

export const PermissionModePicker = ({ disabled = false }: { disabled?: boolean }) => {
  const { currentModelConfig } = useModel();
  const updateModelConfig = useUpdateModelConfig();
  const [confirmYoloMode, setConfirmYoloMode] = useAtom(settingAtoms.CONFIRM_YOLO_MODE);
  const [yoloDialogOpen, setYoloDialogOpen] = useState(false);
  const toolBehavior = getToolBehavior(currentModelConfig);
  const selected =
    PERMISSION_MODES.find((mode) => mode.value === toolBehavior) ?? PERMISSION_MODES[0];
  const SelectedIcon = selected.icon;

  const selectMode = (value: ToolBehavior) => {
    if (value === "yolo" && toolBehavior !== "yolo" && confirmYoloMode !== false) {
      setYoloDialogOpen(true);
      return;
    }
    updateModelConfig({ toolBehavior: value });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled}
            aria-label={`Permission mode: ${selected.label}`}
            className={cn(
              "text-muted-foreground relative min-w-0 shrink px-1.5",
              toolBehavior === "yolo" && "text-destructive hover:text-destructive",
            )}
          >
            <SelectedIcon data-icon="inline-start" />
            <span className="hidden truncate @md/chat:inline">{selected.label}</span>
            <IconChevronDown data-icon="inline-end" className="opacity-60" />
            {selected.value !== "auto" && (
              <span className="bg-primary absolute top-0.5 left-0.5 size-1.5 rounded-full" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Permission mode</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={toolBehavior}
              onValueChange={(value) => {
                const mode = PERMISSION_MODES.find((item) => item.value === value);
                if (mode) selectMode(mode.value);
              }}
            >
              {PERMISSION_MODES.map((mode) => (
                <DropdownMenuRadioItem key={mode.value} value={mode.value} className="items-start">
                  <mode.icon className="mt-0.5" />
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <span>{mode.label}</span>
                      {mode.recommended && (
                        <Badge className="text-primary-foreground!">Recommended</Badge>
                      )}
                    </div>
                    <span className="text-muted-foreground text-xs">{mode.description}</span>
                  </div>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem asChild>
              <Link to="/settings#setting-auto-mode">
                <IconSettings />
                Auto mode settings
              </Link>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <YoloModeDialog
        open={yoloDialogOpen}
        onOpenChange={setYoloDialogOpen}
        onConfirm={(dontShowAgain) => {
          if (dontShowAgain) setConfirmYoloMode(false);
          updateModelConfig({ toolBehavior: "yolo" });
        }}
      />
    </>
  );
};
