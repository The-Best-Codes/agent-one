import type { EditorView } from "@codemirror/view";
import { listen } from "@tauri-apps/api/event";
import { useAtom, useAtomValue } from "jotai";
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";

import {
  finishDictationPreview,
  showDictationPreview,
} from "@/components/composer/dictation-preview";
import { useKeyboardShortcut } from "@/hooks/use-keyboard-shortcut";
import { IS_DICTATION_SUPPORTED, type Recording, startRecording } from "@/lib/dictation";
import { dictationLanguageAtom } from "@/lib/jotai/device-atoms";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

function showRecordingError(error: unknown) {
  logger.error("Failed to start dictation", error);
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") {
    return toast.error("AgentOne can't use your microphone", {
      description: "Allow microphone access in your system settings, then try again.",
    });
  }
  if (name === "NotFoundError") {
    return toast.error("No microphone found", {
      description: "Connect a microphone, then try again.",
    });
  }
  return toast.error("Couldn't start dictation");
}

export function useDictation({
  editorRef,
  disabled,
  canSend,
  onSend,
}: {
  editorRef: RefObject<EditorView | null>;
  disabled: boolean;
  canSend: boolean;
  onSend: () => void;
}) {
  const isEnabled = useAtomValue(settingAtoms.DICTATION_ENABLED) && IS_DICTATION_SUPPORTED;
  const [status, setStatus] = useState<"idle" | "starting" | "recording" | "transcribing">("idle");
  const sendWhenDone = useAtomValue(settingAtoms.DICTATION_AUTO_SEND);
  const [isSendQueued, setIsSendQueued] = useState(false);
  const [lastLanguage, setLastLanguage] = useAtom(dictationLanguageAtom);
  const recordingRef = useRef<Recording | null>(null);
  const levelElementRef = useRef<HTMLSpanElement | null>(null);
  const isSendQueuedRef = useRef(false);
  const handlersRef = useRef({ onSend, onDoneTalking: () => {} });
  const isMountedRef = useRef(false);
  const toastIdRef = useRef<string | number | null>(null);
  const isActive = status !== "idle";

  const setLevelElement = useCallback((element: HTMLSpanElement | null) => {
    levelElementRef.current = element;
  }, []);

  const dismissToast = () => {
    if (toastIdRef.current !== null) toast.dismiss(toastIdRef.current);
    toastIdRef.current = null;
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      dismissToast();
      void recordingRef.current?.stop();
      recordingRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isActive) return;
    let toastId: string | number | undefined;
    const dismissDownload = () => {
      if (toastId !== undefined) toast.dismiss(toastId);
      toastId = undefined;
    };
    const unlisten = listen<number | null>("dictation-download", ({ payload }) => {
      if (payload === null || payload === 100) dismissDownload();
      else toastId = toast.loading(`Downloading speech model… ${payload}%`, { id: toastId });
    });
    return () => {
      void unlisten.then((stop) => stop());
      dismissDownload();
    };
  }, [isActive]);

  const queueSend = (isQueued: boolean) => {
    isSendQueuedRef.current = isQueued;
    setIsSendQueued(isQueued);
  };

  const finish = (text: string) => {
    if (!editorRef.current) return;
    finishDictationPreview(editorRef.current, text);
    editorRef.current.focus();
  };

  const stop = () => {
    const recording = recordingRef.current;
    if (!recording) return;
    recordingRef.current = null;
    setStatus("transcribing");
    void recording.stop();
  };

  const start = async () => {
    dismissToast();
    setStatus("starting");
    let liveText = "";
    let recording: Recording;
    try {
      recording = await startRecording(lastLanguage, {
        onLiveText: (text) => {
          liveText = text;
          if (editorRef.current) showDictationPreview(editorRef.current, text);
        },
        onDoneTalking: () => handlersRef.current.onDoneTalking(),
        onLevel: (level) => levelElementRef.current?.style.setProperty("--level", String(level)),
      });
    } catch (error) {
      toastIdRef.current = showRecordingError(error);
      setStatus("idle");
      return;
    }

    if (isMountedRef.current) {
      recordingRef.current = recording;
      setStatus("recording");
    } else {
      void recording.stop();
    }

    try {
      const result = await recording.result.finally(stop);
      if (!isMountedRef.current) return;
      if (result) setLastLanguage(result.language);
      const text = result?.text ?? "";
      finish(text);
      const hasMessage = !!editorRef.current?.state.doc.toString().trim();
      if (!text && !(isSendQueuedRef.current && hasMessage)) {
        toastIdRef.current = toast.info("Didn't hear any words", {
          description: "Check your microphone, then try again.",
        });
      }
    } catch (error) {
      logger.error("Failed to transcribe dictation", error);
      if (!isMountedRef.current) return;
      finish(liveText);
      queueSend(false);
      toastIdRef.current = toast.error("Couldn't turn your speech into text", {
        description: String(error),
        duration: Infinity,
        closeButton: true,
      });
    }

    const shouldSend = isSendQueuedRef.current;
    flushSync(() => {
      queueSend(false);
      setStatus("idle");
    });
    if (shouldSend) handlersRef.current.onSend();
  };

  const finishAndSend = () => {
    if (!recordingRef.current && status !== "transcribing") return;
    queueSend(true);
    stop();
  };

  useLayoutEffect(() => {
    handlersRef.current = {
      onSend,
      onDoneTalking: () => {
        if (sendWhenDone && canSend) finishAndSend();
      },
    };
  });

  const toggle = () => {
    if (status === "recording") stop();
    else if (status === "idle" && isEnabled && !disabled) void start();
  };

  useKeyboardShortcut("toggleDictation", toggle);

  return {
    isEnabled,
    isActive,
    isSendQueued,
    status,
    setLevelElement,
    toggle,
    finishAndSend,
  };
}
