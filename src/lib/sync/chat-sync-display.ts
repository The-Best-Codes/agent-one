import {
  IconCloudCheck,
  IconCloudDownload,
  IconCloudOff,
  IconCloudUpload,
  IconCloudX,
  type Icon,
} from "@tabler/icons-react";

import { formatRelativeTime } from "@/lib/format-relative-time";
import type { ChatSyncDevice, ChatSyncInfo, ChatSyncState } from "@/lib/sync/chat-sync-manager";

export const CHAT_SYNC_STATE_LABELS: Record<ChatSyncState, { label: string; icon: Icon }> = {
  synced: { label: "Synced", icon: IconCloudCheck },
  pending: { label: "Waiting to Sync", icon: IconCloudUpload },
  downloading: { label: "Syncing…", icon: IconCloudDownload },
  excluded: { label: "Not Syncing", icon: IconCloudOff },
  project: { label: "Not Syncing", icon: IconCloudOff },
  "too-large": { label: "Too Large to Sync", icon: IconCloudX },
};

function deviceLabel(device: ChatSyncDevice): string {
  return device.isThisDevice ? `${device.name} (this device)` : device.name;
}

export function getChatSyncDetails(info: ChatSyncInfo): string[] {
  const lines: string[] = [];
  if (info.firstDevice) lines.push(`First synced from ${deviceLabel(info.firstDevice)}`);
  if (info.lastDevice) {
    const when = info.lastSyncedAt ? ` · ${formatRelativeTime(info.lastSyncedAt)}` : "";
    lines.push(`Last synced from ${deviceLabel(info.lastDevice)}${when}`);
  }
  if (info.state === "project") return ["Chats in projects aren't synced"];
  if (info.state === "too-large") lines.push("This chat is too large to sync");
  if (lines.length === 0 && info.state === "pending") lines.push("Not uploaded yet");
  return lines;
}
