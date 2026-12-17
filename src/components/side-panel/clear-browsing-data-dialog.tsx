import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { clearBrowserData } from "@/lib/browser";
import { clearBrowserHistory } from "@/lib/browser-history";

interface ClearBrowsingDataDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ClearBrowsingDataDialog({ open, onOpenChange }: ClearBrowsingDataDialogProps) {
  const [isClearing, setIsClearing] = useState(false);

  const handleClear = async () => {
    setIsClearing(true);
    try {
      await clearBrowserData();
      clearBrowserHistory();
      onOpenChange(false);
    } catch (error) {
      toast.error("Couldn't clear browsing data", {
        id: "browser-clear-data-error",
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clear browsing data</DialogTitle>
          <DialogDescription>
            This signs you out of every site in the side panel browser and deletes its cookies,
            saved site data, cache, and history. Your chats aren't affected.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={() => void handleClear()} disabled={isClearing}>
            {isClearing && <Spinner data-icon="inline-start" />}
            Clear data
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
