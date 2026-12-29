import { Fragment, useState, type ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent } from "@/components/ui/dialog";

interface DraftDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
  children: (setHasChanges: (hasChanges: boolean) => void) => ReactNode;
}

export function DraftDialog({ open, onOpenChange, className, children }: DraftDialogProps) {
  const [hasChanges, setHasChanges] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  const [draftKey, setDraftKey] = useState(0);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraftKey((current) => current + 1);
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && hasChanges) {
      setConfirmOpen(true);
      return;
    }

    onOpenChange(nextOpen);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className={className}>
          <Fragment key={draftKey}>{children(setHasChanges)}</Fragment>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Discard changes?</AlertDialogTitle>
            <AlertDialogDescription>Your changes haven&apos;t been saved.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Editing</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => onOpenChange(false)}>
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
