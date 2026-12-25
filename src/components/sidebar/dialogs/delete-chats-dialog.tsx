import { type SubmitEvent, useState } from "react";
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
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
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
  const [confirmation, setConfirmation] = useState("");
  const phrase = `DELETE ${chatCount} ${chatCount === 1 ? "CHAT" : "CHATS"} PERMANENTLY`;
  const isConfirmed = confirmation.trim() === phrase;

  const handleClose = () => {
    setConfirmation("");
    onClose();
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isConfirmed) return;
    bulkDeleteChats(chatIds);
    if (activeChatId && chatIds.includes(activeChatId)) {
      void navigate("/chat", { replace: true });
    }
    handleClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {`Delete ${formatCount(chatCount, { one: "chat", other: "chats" })}`}
          </DialogTitle>
          <DialogDescription>
            {`Are you sure you want to delete ${formatCount(chatCount, { one: "chat", other: "chats" })}? This action cannot be undone.`}
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <Field>
            <FieldLabel htmlFor="delete-chats-confirmation">{`Type "${phrase}" to confirm`}</FieldLabel>
            <Input
              id="delete-chats-confirmation"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={!isConfirmed}>
              Delete
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
