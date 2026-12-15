import { IconDownload } from "@tabler/icons-react";
import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePersistence } from "@/contexts/persistence/persistence-hooks";
import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

interface ExportChatsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  chatIds: string[];
  chatCount: number;
}

export const ExportChatsDialog = ({
  isOpen,
  onClose,
  chatIds,
  chatCount,
}: ExportChatsDialogProps) => {
  const { bulkExportChats } = usePersistence();

  const handleExportJSON = async () => {
    const chatDataArray = await bulkExportChats(chatIds);
    const dataStr = JSON.stringify(chatDataArray, null, 2);
    const filePath = await save({
      defaultPath: "agent-one-chats-export.json",
      filters: [{ name: "JSON", extensions: ["json"] }],
    });
    if (!filePath) {
      return;
    }
    await writeTextFile(filePath, dataStr);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {chatCount === 1 ? `Export ${chatCount} chat` : `Export ${chatCount} chats`}
          </DialogTitle>
          <DialogDescription>
            {chatCount === 1
              ? `Export ${chatCount} selected chat as a single JSON file.`
              : `Export ${chatCount} selected chats as a single JSON file.`}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Button
            variant="outline"
            onClick={() => handleExportJSON().catch(logger.error)}
            className="justify-start"
          >
            <IconDownload data-icon="inline-start" />
            Download as JSON
          </Button>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
