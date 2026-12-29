import { IconEye, IconEyeClosed } from "@tabler/icons-react";
import { useState } from "react";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";

interface SecretInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  "aria-invalid"?: boolean;
}

export function SecretInput({
  id,
  value,
  onChange,
  placeholder,
  className,
  "aria-invalid": ariaInvalid,
}: SecretInputProps) {
  const resolvedPlaceholder = placeholder ?? "Enter secret value";
  const [showValue, setShowValue] = useState(false);

  return (
    <InputGroup className={className}>
      <InputGroupInput
        id={id}
        type={showValue ? "text" : "password"}
        autoSave="off"
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={resolvedPlaceholder}
        aria-invalid={ariaInvalid}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          onClick={() => setShowValue((previous) => !previous)}
          size="icon-xs"
          title={showValue ? "Hide value" : "Show value"}
          aria-label={showValue ? "Hide value" : "Show value"}
          aria-pressed={showValue}
        >
          {showValue ? <IconEyeClosed /> : <IconEye />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}
