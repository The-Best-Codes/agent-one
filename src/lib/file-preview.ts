import { open, readFile, stat } from "@tauri-apps/plugin-fs";
import { atom, getDefaultStore } from "jotai";

import { type FileKind, getFileKind, getMediaType, isTextContent } from "@/lib/attachments";
import { getLogger } from "@/lib/logger";
import { openFileTab } from "@/lib/side-panel";

const logger = getLogger(import.meta.url);

const MAX_PREVIEW_BYTES = 100 * 1024 * 1024;
const MAX_TEXT_CHARS = 200_000;

export type FilePreviewContent =
  | { status: "missing" }
  | { status: "folder" }
  | { status: "none"; size: number }
  | { status: "text"; size: number; text: string }
  | { status: "media"; size: number; kind: Exclude<FileKind, "other">; url: string };

export const filePreviewDialogAtom = atom<string | null>(null);

export function openFilePreview(path: string, chatId: string | null) {
  if (chatId) openFileTab(chatId, path);
  else getDefaultStore().set(filePreviewDialogAtom, path);
}

export async function getFileVersion(path: string): Promise<string | null> {
  try {
    const { mtime, size } = await stat(path);
    return `${mtime?.getTime()}-${size}`;
  } catch {
    return null;
  }
}

async function readFileStart(path: string, length: number) {
  const file = await open(path);
  try {
    const bytes = new Uint8Array(length);
    return bytes.subarray(0, (await file.read(bytes)) ?? 0);
  } finally {
    await file.close();
  }
}

export async function loadFilePreview(
  path: string,
  isInline: boolean,
): Promise<FilePreviewContent> {
  try {
    const { isDirectory, size } = await stat(path);
    if (isDirectory) return { status: "folder" };
    const mediaType = getMediaType(path);
    const kind = getFileKind(mediaType);
    if (isInline && kind !== "image") return { status: "none", size };
    if (kind !== "other") {
      if (size > MAX_PREVIEW_BYTES) return { status: "none", size };
      const bytes = await readFile(path);
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mediaType }));
      return { status: "media", size, kind, url };
    }
    const bytes = await readFileStart(path, Math.min(size, MAX_TEXT_CHARS * 4));
    if (!isTextContent(bytes)) return { status: "none", size };
    return {
      status: "text",
      size,
      text: new TextDecoder().decode(bytes).slice(0, MAX_TEXT_CHARS),
    };
  } catch (error) {
    logger.warn("Failed to load file preview", error);
    return { status: "missing" };
  }
}
