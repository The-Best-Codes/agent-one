import { IconPlayerStopFilled, IconVolume, IconVolumeOff } from "@tabler/icons-react";
import { useAtom, useAtomValue } from "jotai";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  generateTtsAudio,
  normalizeTtsSettings,
  speakWithSystemVoice,
  splitTtsText,
  SYSTEM_TTS_OPTION,
} from "@/lib/ai/tts";
import { apiKeyAtomFamily } from "@/lib/jotai/api-key-atoms";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { ttsPlaybackControllerAtom, ttsPlaybackStateAtom } from "@/lib/jotai/tts-atoms";
import { getLogger } from "@/lib/logger";
import { cn } from "@/lib/utils";

const logger = getLogger(import.meta.url);

export function TtsButton({
  messageId,
  getText,
  className,
}: {
  messageId: string;
  getText: () => string;
  className?: string;
}) {
  const [ttsState, setTtsState] = useAtom(ttsPlaybackStateAtom);
  const [controller, setController] = useAtom(ttsPlaybackControllerAtom);
  const rawTtsSettings = useAtomValue(settingAtoms.TTS);
  const apiKeys = {
    openai: useAtomValue(apiKeyAtomFamily("tts-openai")),
    elevenlabs: useAtomValue(apiKeyAtomFamily("tts-elevenlabs")),
    google: useAtomValue(apiKeyAtomFamily("tts-google")),
  };
  const ttsSettings = normalizeTtsSettings(rawTtsSettings);
  const isCurrentMessage = ttsState.messageId === messageId;
  const isDisabled = isCurrentMessage && ["loading", "error"].includes(ttsState.status);

  const stopPlayback = () => {
    controller?.stop();
    setController(null);
    setTtsState({ status: "idle", messageId: null });
  };

  const handleClick = async () => {
    if (isCurrentMessage && ttsState.status === "playing") {
      stopPlayback();
      return;
    }

    const chunks = splitTtsText(getText(), ttsSettings.splitting);
    if (chunks.length === 0) {
      return;
    }

    stopPlayback();

    const abortController = new AbortController();
    const { signal } = abortController;

    const fail = (error: unknown) => {
      setController(null);
      logger.error("Error generating speech:", error);
      setTtsState({ status: "error", messageId });
      window.setTimeout(
        () =>
          setTtsState((current) =>
            current.status === "error" && current.messageId === messageId
              ? { status: "idle", messageId: null }
              : current,
          ),
        1500,
      );
    };

    if (ttsSettings.provider === SYSTEM_TTS_OPTION.id) {
      setController({ stop: () => abortController.abort() });
      setTtsState({ status: "loading", messageId });
      try {
        await speakWithSystemVoice(chunks, ttsSettings.system, signal, () =>
          setTtsState({ status: "playing", messageId }),
        );
        if (signal.aborted) {
          return;
        }
        setController(null);
        setTtsState({ status: "idle", messageId: null });
      } catch (error) {
        if (!signal.aborted) {
          abortController.abort();
          fail(error);
        }
      }
      return;
    }
    const audio = new Audio();
    let objectUrl: string | null = null;

    const releaseObjectUrl = () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
    };

    const cleanup = () => {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      releaseObjectUrl();
    };

    const keys = {
      openai: apiKeys.openai,
      elevenlabs: apiKeys.elevenlabs,
      google: apiKeys.google,
    };
    const requests: Array<ReturnType<typeof generateTtsAudio>> = [];
    const requestUpTo = (index: number) => {
      while (requests.length < chunks.length && requests.length <= index) {
        const request = generateTtsAudio(chunks[requests.length], ttsSettings, keys, signal);
        request.catch(() => undefined);
        requests.push(request);
      }
    };

    const playToEnd = () =>
      new Promise<void>((resolve, reject) => {
        const finish = () => {
          audio.onended = null;
          audio.onerror = null;
          signal.removeEventListener("abort", finish);
          resolve();
        };
        audio.onended = finish;
        audio.onerror = () => {
          audio.onended = null;
          audio.onerror = null;
          signal.removeEventListener("abort", finish);
          reject(new Error("Audio playback failed."));
        };
        signal.addEventListener("abort", finish, { once: true });
      });

    setController({
      stop: () => {
        abortController.abort();
        cleanup();
      },
    });
    setTtsState({ status: "loading", messageId });

    try {
      for (let index = 0; index < chunks.length; index++) {
        requestUpTo(index + ttsSettings.splitting.prefetchCount);
        const { uint8Array, mediaType } = await requests[index];
        if (signal.aborted) {
          return;
        }

        releaseObjectUrl();
        objectUrl = URL.createObjectURL(
          new Blob([new Uint8Array(uint8Array)], { type: mediaType }),
        );
        audio.src = objectUrl;
        const ended = playToEnd();
        await audio.play();
        if (index === 0) {
          setTtsState({ status: "playing", messageId });
        }
        await ended;
        if (signal.aborted) {
          return;
        }
      }

      cleanup();
      setController(null);
      setTtsState({ status: "idle", messageId: null });
    } catch (error) {
      if (signal.aborted) {
        return;
      }

      abortController.abort();
      cleanup();
      fail(error);
    }
  };

  const icon = isCurrentMessage ? ttsState.status : "idle";

  return (
    <Button
      onClick={() => void handleClick()}
      disabled={isDisabled}
      className={cn("size-8", className)}
      size="icon-sm"
      variant={icon === "playing" ? "destructive" : "outline"}
      aria-label={icon === "playing" ? "Stop reading aloud" : "Read aloud"}
    >
      {icon === "loading" ? (
        <Spinner />
      ) : icon === "error" ? (
        <IconVolumeOff />
      ) : icon === "playing" ? (
        <IconPlayerStopFilled />
      ) : (
        <IconVolume />
      )}
    </Button>
  );
}
