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
import { formatCount } from "@/lib/intl";
import type { Project } from "@/lib/projects";

interface MoveChatsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  chatIds: string[];
  project: Project | undefined;
}

export const MoveChatsDialog = ({ isOpen, onClose, chatIds, project }: MoveChatsDialogProps) => {
  const { setChatsProject } = usePersistence();
  const count = formatCount(chatIds.length, { one: "chat", other: "chats" });

  const handleMove = () => {
    setChatsProject(chatIds, project?.id);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{project ? `Move ${count}` : `Remove ${count} from Project`}</DialogTitle>
          <DialogDescription>
            {project
              ? `Are you sure you want to move ${count} to "${project.name}"?`
              : `Are you sure you want to remove ${count} from ${chatIds.length === 1 ? "its" : "their"} project? Nothing will be deleted.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleMove}>{project ? "Move" : "Remove"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
