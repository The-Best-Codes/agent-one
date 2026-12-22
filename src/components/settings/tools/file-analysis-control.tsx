import { IconRestore, IconSettings } from "@tabler/icons-react";
import { useAtom } from "jotai";
import { RESET } from "jotai/utils";

import { FileAnalysisModelsControl } from "@/components/settings/model-controls";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { settingAtoms } from "@/lib/jotai/settings-atoms";

interface FileAnalysisControlProps {
  id: string;
  label: string;
}

export function FileAnalysisControl({ id, label }: FileAnalysisControlProps) {
  const [enabled, setEnabled] = useAtom(settingAtoms.FILE_ANALYSIS_ENABLED);
  const [models, setModels] = useAtom(settingAtoms.FILE_ANALYSIS_MODELS);
  const isDefault = !Object.values(models ?? {}).some(Boolean);

  return (
    <>
      <Dialog>
        <DialogTrigger asChild>
          <Button
            variant="outline"
            size="icon-xs"
            disabled={!enabled}
            aria-label={`Configure ${label}`}
          >
            <IconSettings />
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Models for Analyzing Files</DialogTitle>
            <DialogDescription>Pick a model that can read each type of file.</DialogDescription>
          </DialogHeader>
          <FileAnalysisModelsControl />
          <DialogFooter showCloseButton>
            <Button
              variant="destructive"
              className="sm:mr-auto"
              disabled={isDefault}
              onClick={() => setModels(RESET)}
            >
              <IconRestore data-icon="inline-start" />
              Reset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Switch id={id} checked={enabled} onCheckedChange={setEnabled} aria-label={label} />
    </>
  );
}
