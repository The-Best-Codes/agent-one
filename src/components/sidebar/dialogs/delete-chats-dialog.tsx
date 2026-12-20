import { useNavigate, useParams } from "react-router";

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

interface DeleteChatsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  chatIds: string[];
  chatCount: number;
}

export const DeleteChatsDialog = ({
  isOpen,
  onClose,
  chatIds,
  chatCount,
}: DeleteChatsDialogProps) => {
  const { id: activeChatId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { bulkDeleteChats } = usePersistence();

  const handleDelete = () => {
    bulkDeleteChats(chatIds);
    if (activeChatId && chatIds.includes(activeChatId)) {
      void navigate("/chat", { replace: true });
    }
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {`Delete ${formatCount(chatCount, { one: "chat", other: "chats" })}`}
          </DialogTitle>
          <DialogDescription>
            {`Are you sure you want to delete ${formatCount(chatCount, { one: "chat", other: "chats" })}? This action cannot be undone.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleDelete}>
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
