import { IconBrain } from "@tabler/icons-react";
import { useAtom } from "jotai";
import { useState } from "react";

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
import { FieldDescription } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { formatNumber } from "@/lib/intl";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { MAX_MEMORY_CHARS, memoryToText, textToMemory } from "@/lib/memory";

import { ToolAccessSwitch } from "./tools/tool-controls";
import { TOOL_SETS } from "./tools/tools-metadata";

export function MemoryControl() {
  const [memory, setMemory] = useAtom(settingAtoms.MEMORY);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<{ memory: string[]; basedOn: string }>();
  const savedText = memoryToText(memory);
  const changedWhileEditing = draft !== undefined && draft.basedOn !== savedText;

  const close = () => {
    setOpen(false);
    setDraft(undefined);
  };

  const save = () => {
    if (draft) setMemory(textToMemory(memoryToText(draft.memory).trim()));
    close();
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <IconBrain data-icon="inline-start" />
        Memory
      </Button>
      <ToolAccessSwitch toolIds={TOOL_SETS.memory} label="Allow AgentOne to store memories" />
      <Dialog open={open} onOpenChange={(nextOpen) => (nextOpen ? setOpen(true) : close())}>
        <DialogContent className="flex max-h-[90svh] flex-col">
          <DialogHeader>
            <DialogTitle>Memory</DialogTitle>
            <DialogDescription>
              Things AgentOne remembers about you across chats, like your preferences, goals, or
              ongoing projects.
            </DialogDescription>
          </DialogHeader>
          <div className="-mx-4 flex min-h-0 flex-col gap-4 overflow-y-auto px-4 py-1">
            <MemoryEditor
              id="memory-control"
              memory={draft?.memory ?? memory}
              setMemory={(nextMemory) =>
                setDraft((prev) => ({ memory: nextMemory, basedOn: prev?.basedOn ?? savedText }))
              }
            />
            {changedWhileEditing && (
              <Alert>
                <AlertTitle>Memory changed as you edited</AlertTitle>
                <AlertDescription>
                  Saving replaces that change with your version. Loading the latest discards your
                  edits.
                </AlertDescription>
              </Alert>
            )}
          </div>
          <DialogFooter>
            {changedWhileEditing && (
              <Button variant="outline" className="sm:mr-auto" onClick={() => setDraft(undefined)}>
                Load Latest
              </Button>
            )}
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button onClick={save} disabled={!draft}>
              {changedWhileEditing ? "Save Anyway" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function MemoryEditor({
  id,
  memory,
  setMemory,
}: {
  id: string;
  memory: string[];
  setMemory: (memory: string[]) => void;
}) {
  const text = memoryToText(memory);
  const isOverLimit = text.length > MAX_MEMORY_CHARS;

  return (
    <div className="flex flex-col gap-2">
      <Textarea
        id={id}
        value={text}
        onChange={(event) => setMemory(textToMemory(event.target.value))}
        placeholder="Nothing saved yet. AgentOne adds key facts here as you chat, and you can write your own."
        maxLength={MAX_MEMORY_CHARS}
        aria-describedby={isOverLimit ? `${id}-description` : undefined}
        className="field-sizing-fixed h-72 max-h-[50svh] resize-y"
      />
      <div className="flex items-start justify-between gap-4">
        {isOverLimit && (
          <FieldDescription id={`${id}-description`}>
            This is over the limit. Nothing is lost, but it needs to be shortened before more can be
            added.
          </FieldDescription>
        )}
        <span className="text-muted-foreground ml-auto shrink-0 text-xs tabular-nums">
          {formatNumber(text.length)} / {formatNumber(MAX_MEMORY_CHARS)}
        </span>
      </div>
    </div>
  );
}
