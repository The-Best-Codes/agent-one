import { useState } from "react";

import { SecretInput } from "@/components/a1/input/secret-input";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import { isOAuthAppIncomplete } from "../model";

interface OAuthAppFieldsProps {
  idPrefix: string;
  clientId: string;
  onClientIdChange: (value: string) => void;
  clientSecret: string;
  onClientSecretChange: (value: string) => void;
  secretPlaceholder?: string;
  note?: string;
  defaultOpen?: boolean;
}

export function OAuthAppFields({
  idPrefix,
  clientId,
  onClientIdChange,
  clientSecret,
  onClientSecretChange,
  secretPlaceholder,
  note,
  defaultOpen = false,
}: OAuthAppFieldsProps) {
  const missingId = isOAuthAppIncomplete(clientId, clientSecret);
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Accordion
      type="single"
      collapsible
      value={open || missingId ? "oauth" : ""}
      onValueChange={(value) => setOpen(value === "oauth")}
      className="rounded-md border px-2"
    >
      <AccordionItem value="oauth" className="border-b-0">
        <AccordionTrigger className="items-center gap-3 px-1 py-3 hover:no-underline">
          <span className="flex min-w-0 flex-col gap-0.5">
            <span>
              OAuth app <span className="text-muted-foreground font-normal">(optional)</span>
            </span>
            <span className="text-muted-foreground text-xs font-normal">
              Only needed if the service asks you to create your own OAuth app.
            </span>
          </span>
        </AccordionTrigger>
        <AccordionContent className="h-auto px-1 pb-3">
          <FieldGroup className="gap-4">
            <FieldDescription className="mb-0!">
              Use http://127.0.0.1/callback as the redirect address. AgentOne uses a different port
              each time, so the service needs to accept any port.{note ? ` ${note}` : ""}
            </FieldDescription>
            <Field data-invalid={missingId || undefined}>
              <FieldLabel htmlFor={`${idPrefix}-oauth-client-id`}>Client ID</FieldLabel>
              <Input
                id={`${idPrefix}-oauth-client-id`}
                value={clientId}
                onChange={(event) => onClientIdChange(event.target.value)}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={missingId || undefined}
              />
              {missingId ? <FieldError>Enter a client ID to use the secret.</FieldError> : null}
            </Field>
            <Field>
              <FieldLabel htmlFor={`${idPrefix}-oauth-client-secret`}>
                Client secret
                <span className="text-muted-foreground">(optional)</span>
              </FieldLabel>
              <SecretInput
                id={`${idPrefix}-oauth-client-secret`}
                value={clientSecret}
                onChange={onClientSecretChange}
                placeholder={secretPlaceholder ?? ""}
              />
            </Field>
          </FieldGroup>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
