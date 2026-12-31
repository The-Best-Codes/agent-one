import { useEffect, useRef, useState } from "react";

import { type FilePreviewContent, getFileVersion, loadFilePreview } from "@/lib/file-preview";

const WATCH_INTERVAL_MS = 2000;

function revokeContent(content: FilePreviewContent | null) {
  if (content?.status === "media") URL.revokeObjectURL(content.url);
}

export function useFilePreview(
  path: string,
  { isInline = false, isVisible = true }: { isInline?: boolean; isVisible?: boolean } = {},
) {
  const [content, setContent] = useState<FilePreviewContent | null>(null);
  const loadedRef = useRef<{ version: string | null; content: FilePreviewContent } | null>(null);

  useEffect(() => {
    if (!isVisible) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const refresh = async () => {
      const version = await getFileVersion(path);
      if (cancelled) return;
      if (loadedRef.current?.version !== version) {
        const next = await loadFilePreview(path, isInline);
        if (cancelled) return revokeContent(next);
        revokeContent(loadedRef.current?.content ?? null);
        loadedRef.current = { version, content: next };
        setContent(next);
      }
      if (!isInline) timer = setTimeout(() => void refresh(), WATCH_INTERVAL_MS);
    };
    void refresh();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [path, isInline, isVisible]);

  useEffect(
    () => () => {
      revokeContent(loadedRef.current?.content ?? null);
      loadedRef.current = null;
    },
    [],
  );

  return content;
}
