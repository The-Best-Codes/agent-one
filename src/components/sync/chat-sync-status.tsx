import { IconAlertCircle, IconCloudX } from "@tabler/icons-react";
import { useAtomValue } from "jotai";

import { RelativeTime } from "@/components/common/relative-time";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { formatCount, formatList, formatNumber } from "@/lib/intl";
import { chatSyncStatusAtom } from "@/lib/jotai/sync-atoms";

export function ChatSyncStatus() {
  const status = useAtomValue(chatSyncStatusAtom);
  if (status.phase === "off") return null;

  const percent =
    status.totalChats > 0 ? Math.round((status.syncedChats / status.totalChats) * 100) : 100;
  const pending = status.pendingUploads + status.pendingDownloads;

  const details: string[] = [];
  if (pending > 0) {
    const parts: string[] = [];
    if (status.pendingUploads > 0) parts.push(`${formatNumber(status.pendingUploads)} to upload`);
    if (status.pendingDownloads > 0) {
      parts.push(`${formatNumber(status.pendingDownloads)} to download`);
    }
    details.push(`${status.phase === "syncing" ? "Syncing" : "Waiting"}: ${formatList(parts)}.`);
  } else if (status.phase === "syncing") {
    details.push("Checking for changes…");
  } else {
    details.push("All chats are synced.");
  }
  if (status.tooLarge > 0) {
    details.push(
      `${formatCount(status.tooLarge, { one: "chat is", other: "chats are" })} too large to sync.`,
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {status.phase === "error" && (
        <Alert variant="destructive">
          <IconAlertCircle />
          <AlertTitle>Chat sync failed</AlertTitle>
          <AlertDescription>
            {status.error ?? "Couldn't reach the sync server."} AgentOne will keep retrying.
          </AlertDescription>
        </Alert>
      )}
      {status.phase === "quota" && (
        <Alert>
          <IconCloudX />
          <AlertTitle>Chat sync storage is full</AlertTitle>
          <AlertDescription>
            New changes won't upload until you delete synced chats or upgrade your plan.
          </AlertDescription>
        </Alert>
      )}
      <Field>
        <FieldLabel htmlFor={pending > 0 ? "chat-sync-progress" : undefined}>
          <span>Chats synced</span>
          <span className="text-muted-foreground ml-auto tabular-nums">
            {`${formatNumber(status.syncedChats)} of ${formatNumber(status.totalChats)}`}
          </span>
        </FieldLabel>
        {pending > 0 && <Progress id="chat-sync-progress" value={percent} />}
        <FieldDescription>
          {details.join(" ")}
          {status.lastSyncedAt && (
            <>
              {" "}
              Last synced <RelativeTime timestamp={status.lastSyncedAt} />.
            </>
          )}
        </FieldDescription>
      </Field>
    </div>
  );
}
