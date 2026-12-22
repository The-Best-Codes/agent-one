import { IconRestore } from "@tabler/icons-react";
import { useAtom } from "jotai";

import { ModelSelector } from "@/components/composer/model-selector";
import { SettingsRow } from "@/components/settings/setting-controls";
import { Button } from "@/components/ui/button";
import { useModelCatalog } from "@/hooks/ai/use-model-catalog";
import type { FileKind } from "@/lib/attachments";
import { settingAtoms } from "@/lib/jotai/settings-atoms";

const KINDS: { kind: FileKind; label: string }[] = [
  { kind: "image", label: "Images" },
  { kind: "video", label: "Videos" },
  { kind: "audio", label: "Audio" },
  { kind: "pdf", label: "PDFs" },
  { kind: "other", label: "Other files" },
];

interface ChatModelSelectorProps {
  id: string;
  modelId: string;
  onModelIdChange: (modelId: string) => void;
}

function ChatModelSelector({ id, modelId, onModelIdChange }: ChatModelSelectorProps) {
  const { getChatModelById } = useModelCatalog();

  return (
    <ModelSelector
      id={id}
      value={modelId ? (getChatModelById(modelId) ?? null) : null}
      onValueChange={onModelIdChange}
      placeholder={modelId ? "Unavailable, using chat model" : "Same as chat model"}
      className="w-64 max-w-full min-w-0 shrink"
      popoverClassName="w-64"
    />
  );
}

export function AutoModeModelControl() {
  const [modelId, setModelId] = useAtom(settingAtoms.AUTO_MODE_MODEL);

  return (
    <ChatModelSelector
      id="auto-mode-model-control"
      modelId={modelId}
      onModelIdChange={setModelId}
    />
  );
}

export function FileAnalysisModelsControl() {
  const [value, setValue] = useAtom(settingAtoms.FILE_ANALYSIS_MODELS);
  const modelIds = value && typeof value === "object" ? value : {};

  return (
    <div className="flex flex-col gap-1.5">
      {KINDS.map(({ kind, label }) => {
        const id = `file-analysis-model-${kind}`;
        const modelId = typeof modelIds[kind] === "string" ? modelIds[kind] : "";
        return (
          <SettingsRow key={kind} label={label} htmlFor={id} layout="row">
            {modelId && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setValue({ ...modelIds, [kind]: "" })}
                aria-label={`Reset ${label.toLowerCase()} model to default`}
              >
                <IconRestore />
              </Button>
            )}
            <ChatModelSelector
              id={id}
              modelId={modelId}
              onModelIdChange={(nextId) => setValue({ ...modelIds, [kind]: nextId })}
            />
          </SettingsRow>
        );
      })}
    </div>
  );
}
