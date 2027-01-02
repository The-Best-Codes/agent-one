import { Channel, invoke } from "@tauri-apps/api/core";
import { platform } from "@tauri-apps/plugin-os";

import { getLogger } from "@/lib/logger";
import recorderWorkletUrl from "@/workers/recorder.worklet?worker&url";

const logger = getLogger(import.meta.url);

const SAMPLE_RATE = 16_000;
const LIVE_INTERVAL_MS = 200;
const LEVEL_INTERVAL_SAMPLES = 1024;

export const IS_DICTATION_SUPPORTED = !["android", "ios"].includes(platform());

interface Dictation {
  text: string;
  language: string;
}

export interface Recording {
  result: Promise<Dictation | null>;
  stop: () => Promise<void>;
}

export interface RecordingHandlers {
  onLiveText: (text: string) => void;
  onDoneTalking: () => void;
  onLevel: (level: number) => void;
}

type LiveEvent = { type: "text"; text: string } | { type: "doneTalking" };

function createLevelMeter(onLevel: (level: number) => void) {
  let energy = 0;
  let count = 0;
  return (samples: Float32Array) => {
    for (const sample of samples) energy += sample * sample;
    count += samples.length;
    if (count < LEVEL_INTERVAL_SAMPLES) return;
    const decibels = 10 * Math.log10(energy / count + 1e-10);
    onLevel(Math.min(1, Math.max(0, (decibels + 55) / 35)));
    energy = 0;
    count = 0;
  };
}

function joinAudio(chunks: Float32Array[]) {
  const audio = new Float32Array(chunks.reduce((length, chunk) => length + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    audio.set(chunk, offset);
    offset += chunk.length;
  }
  return audio;
}

function getPreferredLanguages(lastLanguage: string) {
  const languages = navigator.languages.map((tag) =>
    tag.startsWith("zh")
      ? new Intl.Locale(tag).maximize().toString()
      : tag.replace(/^n[bn](?=-|$)/, "no"),
  );
  return [lastLanguage, ...languages].filter(Boolean);
}

function startLiveDictation(
  chunks: Float32Array[],
  lastLanguage: string,
  { onLiveText, onDoneTalking }: RecordingHandlers,
) {
  let isStopped = false;
  let isFinished = false;
  let sending = Promise.resolve();

  const result = invoke<Dictation | null>("dictation_live", {
    languages: getPreferredLanguages(lastLanguage),
    onEvent: new Channel<LiveEvent>((event) => {
      if (isFinished) return;
      if (event.type === "text") onLiveText(event.text);
      else if (!isStopped) onDoneTalking();
    }),
  }).finally(() => {
    isFinished = true;
  });

  const sendAudio = () => {
    sending = sending.then(async () => {
      if (chunks.length === 0) return;
      try {
        await invoke("dictation_live_push", joinAudio(chunks.splice(0)).buffer);
      } catch (error) {
        logger.error("Failed to send dictation audio", error);
      }
    });
    return sending;
  };
  const interval = setInterval(() => void sendAudio(), LIVE_INTERVAL_MS);

  return {
    result,
    stop: async (release: () => Promise<void>) => {
      isStopped = true;
      clearInterval(interval);
      await release();
      if (isFinished) return;
      await sendAudio();
      await invoke("dictation_live_stop").catch((error: unknown) =>
        logger.error("Failed to stop dictation", error),
      );
    },
  };
}

export async function startRecording(
  lastLanguage: string,
  handlers: RecordingHandlers,
): Promise<Recording> {
  const context = new AudioContext({ sampleRate: SAMPLE_RATE });
  let stream: MediaStream | undefined;

  const release = async () => {
    stream?.getTracks().forEach((track) => track.stop());
    await context
      .close()
      .catch((error: unknown) => logger.error("Failed to close the audio recorder", error));
  };

  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    await context.audioWorklet.addModule(recorderWorkletUrl);
    await context.resume();

    const chunks: Float32Array[] = [];
    const recorder = new AudioWorkletNode(context, "recorder", {
      numberOfOutputs: 0,
      channelCount: 1,
      channelCountMode: "explicit",
    });
    const measureLevel = createLevelMeter(handlers.onLevel);
    recorder.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
      chunks.push(data);
      measureLevel(data);
    };
    context.createMediaStreamSource(stream).connect(recorder);
    const { result, stop } = startLiveDictation(chunks, lastLanguage, handlers);

    return { result, stop: () => stop(release) };
  } catch (error) {
    await release();
    throw error;
  }
}
