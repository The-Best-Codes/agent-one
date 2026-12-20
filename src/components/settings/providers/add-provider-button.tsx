import { IconPlus } from "@tabler/icons-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { NewCustomProviderData } from "@/lib/jotai/custom-provider-atoms";

import { AddOpenAICompatibleDialog } from "./provider-dialogs";

interface AddProviderButtonProps {
  onAddProvider: (data: NewCustomProviderData, apiKey: string) => void;
}

export function AddProviderButton({ onAddProvider }: AddProviderButtonProps) {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <>
      <Button variant="outline" aria-label="Add Provider" onClick={() => setDialogOpen(true)}>
        <IconPlus data-icon="inline-start" />
        <span className="sm:hidden">Add</span>
        <span className="hidden sm:inline">Add Provider</span>
      </Button>

      <AddOpenAICompatibleDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onAdd={onAddProvider}
      />
    </>
  );
}
