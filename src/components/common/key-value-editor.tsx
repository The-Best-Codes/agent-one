import {
  IconDeviceFloppy,
  IconEye,
  IconEyeClosed,
  IconPlus,
  IconRestore,
  IconX,
} from "@tabler/icons-react";
import { useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type DraftEntry = [string, string];

function toDraft(record: Record<string, string>): DraftEntry[] {
  return Object.entries(record);
}

function isBlank([key, value]: DraftEntry): boolean {
  return !key.trim() && !value.trim();
}

function toRecord(draft: DraftEntry[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const entry of draft) {
    if (entry[0].trim()) result[entry[0]] = entry[1];
  }
  return result;
}

function getDuplicateKeys(draft: DraftEntry[]): Set<number> {
  const seen = new Map<string, number>();
  const dupes = new Set<number>();
  for (let i = 0; i < draft.length; i++) {
    const key = draft[i][0].trim();
    if (!key) continue;
    if (seen.has(key)) {
      dupes.add(seen.get(key)!);
      dupes.add(i);
    } else {
      seen.set(key, i);
    }
  }
  return dupes;
}

function isMissingKey(entry: DraftEntry): boolean {
  return !entry[0].trim() && !isBlank(entry);
}

function hasEmptyKeys(draft: DraftEntry[]): boolean {
  return draft.some(isMissingKey);
}

interface KeyValueEditorCopy {
  label: string;
  keyName: string;
  keyPrefix: string;
  addLabel: string;
  emptyLabel: string;
  maskValues: boolean;
}

const ENV_VARS_COPY: KeyValueEditorCopy = {
  label: "Environment Variables",
  keyName: "Variable name",
  keyPrefix: "env",
  addLabel: "Add Variable",
  emptyLabel: "No environment variables will be set.",
  maskValues: true,
};

const HTTP_HEADERS_COPY: KeyValueEditorCopy = {
  label: "HTTP Headers",
  keyName: "Header name",
  keyPrefix: "header",
  addLabel: "Add Header",
  emptyLabel: "No headers will be sent.",
  maskValues: false,
};

interface KeyValueEditorProps {
  id: string;
  onChange: (record: Record<string, string>) => void;
  onValidityChange?: (isValid: boolean) => void;
}

export function EnvVarsEditor({
  env,
  ...props
}: KeyValueEditorProps & { env: Record<string, string> }) {
  return <KeyValueEditor {...props} record={env} copy={ENV_VARS_COPY} />;
}

export function HttpHeadersEditor({
  headers,
  ...props
}: KeyValueEditorProps & { headers: Record<string, string> }) {
  return <KeyValueEditor {...props} record={headers} copy={HTTP_HEADERS_COPY} />;
}

function KeyValueEditor({
  id,
  record,
  onChange,
  onValidityChange,
  copy,
}: KeyValueEditorProps & { record: Record<string, string>; copy: KeyValueEditorCopy }) {
  const [syncedRecord, setSyncedRecord] = useState(record);
  const [draft, setDraft] = useState<DraftEntry[]>(() => toDraft(record));
  const [visibleValues, setVisibleValues] = useState<Set<number>>(new Set());
  const keyInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const savesOnEdit = onValidityChange !== undefined;
  const hasChanges = JSON.stringify(toRecord(draft)) !== JSON.stringify(record);

  if (syncedRecord !== record) {
    setSyncedRecord(record);
    if (!savesOnEdit || hasChanges) {
      setDraft(toDraft(record));
      setVisibleValues(new Set());
    }
  }

  const duplicateKeys = useMemo(() => getDuplicateKeys(draft), [draft]);
  const emptyKeys = hasEmptyKeys(draft);
  const canSave = hasChanges && !emptyKeys && duplicateKeys.size === 0;

  const addEntry = () => {
    const lastIndex = draft.length - 1;
    if (lastIndex >= 0 && isBlank(draft[lastIndex])) {
      keyInputRefs.current[lastIndex]?.focus();
      return;
    }
    setDraft((prev) => [...prev, ["", ""]]);
  };

  const updateDraft = (next: DraftEntry[]) => {
    setDraft(next);
    if (savesOnEdit) {
      onChange(toRecord(next));
      onValidityChange(!hasEmptyKeys(next) && getDuplicateKeys(next).size === 0);
    }
  };

  const updateKey = (index: number, newKey: string) => {
    updateDraft(draft.map((entry, i) => (i === index ? [newKey, entry[1]] : entry)));
  };

  const updateValue = (index: number, newValue: string) => {
    updateDraft(draft.map((entry, i) => (i === index ? [entry[0], newValue] : entry)));
  };

  const removeEntry = (index: number) => {
    const next = draft.filter((_, i) => i !== index);
    updateDraft(next);
    setVisibleValues((prev) => {
      const updated = new Set<number>();
      for (const v of prev) {
        if (v < index) updated.add(v);
        else if (v > index) updated.add(v - 1);
      }
      return updated;
    });
    if (!savesOnEdit && !hasEmptyKeys(next) && getDuplicateKeys(next).size === 0) {
      onChange(toRecord(next));
    }
  };

  const toggleVisibility = (index: number) => {
    setVisibleValues((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const handleSave = () => {
    if (!canSave) return;
    onChange(toRecord(draft));
  };

  const handleRevert = () => {
    setDraft(toDraft(record));
    setVisibleValues(new Set());
  };

  return (
    <Field>
      <FieldLabel>{copy.label}</FieldLabel>
      <div className="overflow-hidden rounded-lg border">
        <div className="min-h-11">
          {draft.length > 0 ? (
            <div className="flex flex-col gap-2 p-2">
              {draft.map(([key, value], idx) => {
                const isDupe = duplicateKeys.has(idx);
                const isEmpty = isMissingKey([key, value]);
                const isVisible = visibleValues.has(idx);
                return (
                  <div key={`${id}-${copy.keyPrefix}-${idx}`} className="flex flex-col gap-1">
                    <div className="flex gap-2">
                      <Input
                        ref={(element) => {
                          keyInputRefs.current[idx] = element;
                        }}
                        placeholder={copy.keyName}
                        aria-label={copy.keyName}
                        value={key}
                        onChange={(e) => updateKey(idx, e.target.value)}
                        aria-invalid={isDupe || isEmpty}
                        className="flex-1"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck={false}
                      />
                      <Input
                        placeholder="Value"
                        aria-label="Value"
                        type={copy.maskValues ? (isVisible ? "text" : "password") : undefined}
                        autoComplete={copy.maskValues ? "off" : undefined}
                        value={value}
                        onChange={(e) => updateValue(idx, e.target.value)}
                        className="flex-1"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck={false}
                      />
                      {copy.maskValues && (
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => toggleVisibility(idx)}
                          aria-label={isVisible ? "Hide value" : "Show value"}
                        >
                          {isVisible ? <IconEyeClosed /> : <IconEye />}
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        onClick={() => removeEntry(idx)}
                        aria-label={`Remove ${copy.keyName.toLowerCase()}`}
                      >
                        <IconX />
                      </Button>
                    </div>
                    {isDupe ? (
                      <FieldError>{`Duplicate ${copy.keyName.toLowerCase()}`}</FieldError>
                    ) : isEmpty ? (
                      <FieldError>{`${copy.keyName} cannot be empty`}</FieldError>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-muted-foreground p-3 text-center text-sm">{copy.emptyLabel}</p>
          )}
        </div>
        <div className="bg-muted/50 flex flex-wrap items-center justify-between gap-1 border-t p-1.5">
          {(hasChanges || emptyKeys) && !savesOnEdit ? (
            <div className="flex items-center gap-1">
              <Button type="button" size="sm" onClick={handleSave} disabled={!canSave}>
                <IconDeviceFloppy data-icon="inline-start" />
                Save
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={handleRevert}>
                <IconRestore data-icon="inline-start" />
                Revert
              </Button>
            </div>
          ) : (
            <span className="text-muted-foreground pl-1.5 text-xs">Blank rows are ignored.</span>
          )}
          <Button type="button" variant="outline" size="sm" className="ml-auto" onClick={addEntry}>
            <IconPlus data-icon="inline-start" />
            {copy.addLabel}
          </Button>
        </div>
      </div>
    </Field>
  );
}
