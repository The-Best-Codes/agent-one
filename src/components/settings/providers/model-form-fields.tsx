import { useId } from "react";

import {
  LIMIT_FIELDS,
  type ModelDraft,
  parseLimit,
  parseOptionalNumber,
  PRICE_FIELDS,
  SUPPORT_FIELDS,
} from "@/components/settings/providers/model-draft";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Switch } from "@/components/ui/switch";

interface ModelFormFieldsProps {
  draft: ModelDraft;
  onChange: (draft: ModelDraft) => void;
}

export function ModelFormFields({ draft, onChange }: ModelFormFieldsProps) {
  const formId = useId();

  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${formId}-name`}>Display Name</FieldLabel>
        <Input
          id={`${formId}-name`}
          value={draft.name}
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
          placeholder="Optional label shown in the model picker"
        />
      </Field>

      <div className="grid gap-4 md:grid-cols-2">
        {LIMIT_FIELDS.map(({ key, label, placeholder, description }) => {
          const isInvalid = parseLimit(draft[key]) === null;
          return (
            <Field key={key} data-invalid={isInvalid || undefined}>
              <FieldLabel htmlFor={`${formId}-${key}`}>{label}</FieldLabel>
              <Input
                id={`${formId}-${key}`}
                value={draft[key]}
                onChange={(event) => onChange({ ...draft, [key]: event.target.value })}
                placeholder={placeholder}
                type="number"
                inputMode="numeric"
                min={0}
                aria-invalid={isInvalid}
              />
              <FieldDescription>
                {isInvalid ? "Enter a non-negative number." : description}
              </FieldDescription>
            </Field>
          );
        })}
      </div>

      <FieldSet>
        <FieldLegend variant="label">Price per 1M Tokens</FieldLegend>
        <FieldDescription>
          In US dollars. Used to estimate chat costs. Enter 0 if the model is free.
        </FieldDescription>
        <div className="grid grid-cols-2 gap-4">
          {PRICE_FIELDS.map(({ key, label, placeholder }) => {
            const isInvalid = parseOptionalNumber(draft[key]) === null;
            return (
              <Field key={key} data-invalid={isInvalid || undefined}>
                <FieldLabel htmlFor={`${formId}-${key}`}>{label}</FieldLabel>
                <InputGroup>
                  <InputGroupAddon>
                    <InputGroupText>$</InputGroupText>
                  </InputGroupAddon>
                  <InputGroupInput
                    id={`${formId}-${key}`}
                    value={draft[key]}
                    onChange={(event) => onChange({ ...draft, [key]: event.target.value })}
                    placeholder={placeholder}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    aria-invalid={isInvalid}
                  />
                </InputGroup>
              </Field>
            );
          })}
        </div>
      </FieldSet>

      <FieldGroup className="gap-4">
        {SUPPORT_FIELDS.map(({ key, label }) => (
          <Field key={key} orientation="horizontal">
            <FieldLabel htmlFor={`${formId}-${key}`}>{label}</FieldLabel>
            <Switch
              id={`${formId}-${key}`}
              checked={draft[key]}
              onCheckedChange={(checked) => onChange({ ...draft, [key]: checked })}
            />
          </Field>
        ))}
      </FieldGroup>
    </>
  );
}
