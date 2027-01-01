import { Channel, invoke } from "@tauri-apps/api/core";
import { platform } from "@tauri-apps/plugin-os";

import { getLogger } from "@/lib/logger";
import recorderWorkletUrl from "@/workers/recorder.worklet?worker&url";

const logger = getLogger(import.meta.url);

const SAMPLE_RATE = 16_000;
const LIVE_INTERVAL_MS = 200;
const LEVEL_INTERVAL_SAMPLES = 1024;

export const IS_DICTATION_SUPPORTED = !["android", "ios"].includes(platform());

export interface Recording {
  stop: () => Promise<Float32Array<ArrayBuffer>>;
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

function startLiveText(
  chunks: Float32Array[],
  lastLanguage: string,
  { onLiveText, onDoneTalking }: RecordingHandlers,
) {
  let isStopped = false;
  let isSending = false;
  let sentCount = 0;

  invoke("dictation_live", {
    languages: getPreferredLanguages(lastLanguage),
    onEvent: new Channel<LiveEvent>((event) => {
      if (isStopped) return;
      if (event.type === "text") onLiveText(event.text);
      else onDoneTalking();
    }),
  }).catch((error: unknown) => logger.error("Live dictation failed", error));

  const sendAudio = async () => {
    if (isSending || sentCount === chunks.length) return;
    isSending = true;
    const audio = joinAudio(chunks.slice(sentCount));
    sentCount = chunks.length;
    try {
      await invoke("dictation_live_push", audio.buffer);
    } catch (error) {
      logger.error("Failed to send live dictation audio", error);
    }
    isSending = false;
  };
  const interval = setInterval(() => void sendAudio(), LIVE_INTERVAL_MS);

  return () => {
    isStopped = true;
    clearInterval(interval);
    invoke("dictation_live_stop").catch((error: unknown) =>
      logger.error("Failed to stop live dictation", error),
    );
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
    const stopLiveText = startLiveText(chunks, lastLanguage, handlers);

    return {
      stop: async () => {
        stopLiveText();
        await release();
        return joinAudio(chunks);
      },
    };
  } catch (error) {
    await release();
    throw error;
  }
}

export function transcribeRecording(audio: Float32Array<ArrayBuffer>, lastLanguage: string) {
  return invoke<{ text: string; language: string } | null>("dictation_transcribe", audio.buffer, {
    headers: { "dictation-languages": getPreferredLanguages(lastLanguage).join(",") },
  });
}
