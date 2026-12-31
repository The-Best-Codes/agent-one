import { IconX } from "@tabler/icons-react";
import { useAtom } from "jotai";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { getFileName } from "@/lib/file-icons";
import { filePreviewDialogAtom } from "@/lib/file-preview";

import { FilePreview } from "./file-preview";

export function FilePreviewDialog() {
  const [path, setPath] = useAtom(filePreviewDialogAtom);
  const [shownPath, setShownPath] = useState(path);

  if (path && path !== shownPath) setShownPath(path);

  return (
    <Dialog open={!!path} onOpenChange={(open) => !open && setPath(null)}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="flex h-[min(80vh,44rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
        onCloseAutoFocus={() => setShownPath(null)}
      >
        <DialogTitle className="sr-only">
          {shownPath ? getFileName(shownPath) : "File preview"}
        </DialogTitle>
        {shownPath && (
          <FilePreview
            key={shownPath}
            path={shownPath}
            closeButton={
              <DialogClose asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Close" title="Close">
                  <IconX />
                </Button>
              </DialogClose>
            }
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
