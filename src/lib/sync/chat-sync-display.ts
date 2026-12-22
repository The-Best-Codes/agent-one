import {
  IconCloudCheck,
  IconCloudDownload,
  IconCloudOff,
  IconCloudUpload,
  IconCloudX,
  type Icon,
} from "@tabler/icons-react";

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

interface ChatSyncDetail {
  text: string;
  timestamp?: number | null;
}

export function getChatSyncDetails(info: ChatSyncInfo): ChatSyncDetail[] {
  const lines: ChatSyncDetail[] = [];
  if (info.firstDevice) lines.push({ text: `First synced from ${deviceLabel(info.firstDevice)}` });
  if (info.lastDevice) {
    lines.push({
      text: `Last synced from ${deviceLabel(info.lastDevice)}`,
      timestamp: info.lastSyncedAt,
    });
  }
  if (info.state === "project") return [{ text: "Chats in projects aren't synced" }];
  if (info.state === "too-large") lines.push({ text: "This chat is too large to sync" });
  if (lines.length === 0 && info.state === "pending") lines.push({ text: "Not uploaded yet" });
  return lines;
}
