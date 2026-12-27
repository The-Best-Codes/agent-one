import { homeDir } from "@tauri-apps/api/path";
import { tool } from "ai";
import { z } from "zod";

import {
  type BackgroundRunInfo,
  finishBackgroundTask,
  getBackgroundModelOutput,
  startBackgroundTask,
} from "@/lib/ai/background-tasks";
import { createAbortError, raceWithAbort } from "@/lib/ai/tools/utils/abort";
import { assertProjectFolderExists } from "@/lib/ai/tools/utils/path";
import { getLogger } from "@/lib/logger";
import { spawnCommand } from "@/lib/run-command";
import type { ExecuteCommandToolConfig } from "@/lib/settings/types";

const logger = getLogger(import.meta.url);

export interface ExecuteCommandInput {
  actionLabel?: string;
  command: string;
  timeoutMs?: number;
  runInBackground?: boolean;
  notifyWhenDone?: boolean;
}

export interface ExecuteCommandOutput {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  signal: number | null;
  timedOut: boolean;
  skipped?: boolean;
  stopped?: boolean;
  error?: string;
  background?: BackgroundRunInfo;
}

export type ExecuteCommandLiveStatus = "running" | "stopping" | "completed";

export interface ExecuteCommandLiveState {
  toolCallId: string;
  startedAt: number;
  endedAt: number | null;
  status: ExecuteCommandLiveStatus;
  stdout: string;
  stderr: string;
  terminalText: string;
  terminalLength: number;
  exitCode: number | null;
  signal: number | null;
  timedOut: boolean;
  isBackground: boolean;
  canMoveToBackground: boolean;
  stopRequested: boolean;
  error?: string;
}

const executeCommandLiveStateMap = new Map<string, ExecuteCommandLiveState>();
const executeCommandListenersMap = new Map<string, Set<() => void>>();
const executeCommandKillMap = new Map<string, () => Promise<void>>();
const executeCommandWakeMap = new Map<string, () => void>();

const getLiveState = (toolCallId: string) => executeCommandLiveStateMap.get(toolCallId);

const emitLiveState = (toolCallId: string) => {
  const listeners = executeCommandListenersMap.get(toolCallId);
  if (!listeners) return;
  for (const listener of listeners) {
    listener();
  }
};

const updateLiveState = (
  toolCallId: string,
  updater: (state: ExecuteCommandLiveState) => ExecuteCommandLiveState,
) => {
  const current = getLiveState(toolCallId);
  if (!current) return;
  executeCommandLiveStateMap.set(toolCallId, updater(current));
  emitLiveState(toolCallId);
};

const pruneLiveState = (toolCallId: string) => {
  const state = getLiveState(toolCallId);
  if (
    state?.status === "completed" &&
    !state.isBackground &&
    !state.stopRequested &&
    !executeCommandListenersMap.has(toolCallId)
  ) {
    executeCommandLiveStateMap.delete(toolCallId);
  }
};

export const getExecuteCommandLiveState = (toolCallId: string) => getLiveState(toolCallId);

export const subscribeExecuteCommandLiveState = (toolCallId: string, listener: () => void) => {
  const listeners = executeCommandListenersMap.get(toolCallId) ?? new Set<() => void>();
  listeners.add(listener);
  executeCommandListenersMap.set(toolCallId, listeners);

  return () => {
    const currentListeners = executeCommandListenersMap.get(toolCallId);
    if (!currentListeners) return;
    currentListeners.delete(listener);
    if (currentListeners.size === 0) {
      executeCommandListenersMap.delete(toolCallId);
      pruneLiveState(toolCallId);
    }
  };
};

export const moveCommandToBackground = (toolCallId: string) => {
  updateLiveState(toolCallId, (state) =>
    state.status === "running" && state.canMoveToBackground
      ? { ...state, isBackground: true, canMoveToBackground: false }
      : state,
  );
  executeCommandWakeMap.get(toolCallId)?.();
};

export const stopExecuteCommand = async (toolCallId: string) => {
  updateLiveState(toolCallId, (state) => {
    if (state.status === "completed") {
      return state;
    }
    return {
      ...state,
      status: "stopping",
      stopRequested: true,
    };
  });

  const killed = executeCommandKillMap.get(toolCallId)?.();
  executeCommandWakeMap.get(toolCallId)?.();
  await killed;
};

export const createExecuteCommandTool = (
  config: ExecuteCommandToolConfig,
  cwd?: string,
  backgroundChatId?: string,
) => {
  const canRunInBackground = backgroundChatId !== undefined;

  const baseSchema = z.object({
    actionLabel: z
      .string()
      .describe(
        'A few words telling the user what this command does, starting with a verb, e.g. "Install project dependencies". Shown to the user in place of the command.',
      ),
    command: z.string().describe("The command to execute (passed to the system shell)"),
    timeoutMs: z
      .number()
      .optional()
      .describe(
        `Optional timeout in milliseconds. Defaults to ${config.defaultTimeoutMs}${canRunInBackground ? ", or no timeout for background commands" : ""}.`,
      ),
  });
  const backgroundSchema = baseSchema.extend({
    runInBackground: z
      .boolean()
      .optional()
      .describe(
        "Run the command in the background and continue right away. Use this for commands that keep running, like dev servers and watchers, or slow ones you don't need to wait for. Don't add & to the command.",
      ),
    notifyWhenDone: z
      .boolean()
      .optional()
      .describe(
        "Whether you get an automatic message with the output when a background command finishes, so you can follow up. Defaults to true.",
      ),
  });

  const inputSchema: z.ZodType<ExecuteCommandInput> = canRunInBackground
    ? backgroundSchema
    : baseSchema;

  return tool({
    description:
      "Execute a terminal command and return its output. Works on Windows, macOS, and Linux. Use this for running shell commands, scripts, build tools, git operations, and any other command-line tasks.",
    inputSchema,
    toModelOutput: ({ output, toolCallId }) => {
      const { background, ...result } = output as ExecuteCommandOutput;
      const text = getBackgroundModelOutput({ background }, toolCallId, backgroundChatId);
      return text === undefined ? { type: "json", value: result } : { type: "text", value: text };
    },
    execute: async function* (input, { abortSignal, toolCallId }) {
      logger.verbose("Executing executeCommand tool with input:", input);

      abortSignal?.throwIfAborted();

      const startInBackground = canRunInBackground && input.runInBackground === true;
      const timeoutMs =
        input.timeoutMs ?? (startInBackground ? undefined : config.defaultTimeoutMs);
      await raceWithAbort(assertProjectFolderExists(cwd), abortSignal);
      const workingDir = cwd ?? (await raceWithAbort(homeDir(), abortSignal));

      const startedAt = Date.now();
      executeCommandLiveStateMap.set(toolCallId, {
        toolCallId,
        startedAt,
        endedAt: null,
        status: "running",
        stdout: "",
        stderr: "",
        terminalText: "",
        terminalLength: 0,
        exitCode: null,
        signal: null,
        timedOut: false,
        isBackground: startInBackground,
        canMoveToBackground: canRunInBackground && !startInBackground,
        stopRequested: false,
      });
      emitLiveState(toolCallId);

      let stdout = "";
      let stderr = "";
      let pendingStdout = "";
      let pendingStderr = "";
      let pendingTerminalText = "";
      let flushTimeoutId: ReturnType<typeof setTimeout> | null = null;
      let timedOut = false;
      let done = false;
      let exitCode: number | null = null;
      let signal: number | null = null;
      let error: string | undefined;

      const truncateScrollback = (text: string) => {
        const maxChars = config.maxScrollbackChars;
        if (maxChars <= 0 || text.length <= maxChars) return text;
        const marker = `[truncated to ${maxChars} characters]\n`;
        const available = Math.max(0, maxChars - marker.length);
        return marker + text.slice(-available);
      };

      const flush = () => {
        if (flushTimeoutId) {
          clearTimeout(flushTimeoutId);
          flushTimeoutId = null;
        }

        if (pendingStdout || pendingStderr) {
          if (pendingStdout) {
            stdout = truncateScrollback(stdout + pendingStdout);
            pendingStdout = "";
          }
          if (pendingStderr) {
            stderr = truncateScrollback(stderr + pendingStderr);
            pendingStderr = "";
          }

          const newText = pendingTerminalText;
          pendingTerminalText = "";
          updateLiveState(toolCallId, (state) => ({
            ...state,
            stdout,
            stderr,
            terminalText: (state.terminalText + newText).slice(-2 * config.maxScrollbackChars),
            terminalLength: state.terminalLength + newText.length,
          }));
          hasNewOutput = true;
          wake();
        }
      };

      const queueUpdate = (type: "stdout" | "stderr", data: string) => {
        if (type === "stdout") {
          pendingStdout += data;
        } else {
          pendingStderr += data;
        }
        pendingTerminalText += data;

        if (!flushTimeoutId) {
          flushTimeoutId = setTimeout(flush, 100);
        }
      };

      let hasNewOutput = false;
      let resolveWait: (() => void) | null = null;

      const wake = () => {
        resolveWait?.();
        resolveWait = null;
      };

      const controller = new AbortController();
      const onAbort = () => controller.abort();
      if (abortSignal?.aborted) onAbort();
      abortSignal?.addEventListener("abort", onAbort, { once: true });

      const { handle, result } = spawnCommand(input.command, {
        cwd: workingDir,
        signal: controller.signal,
        windowsShell: "powershell",
        onStdout: (data) => {
          queueUpdate("stdout", data);
        },
        onStderr: (data) => {
          queueUpdate("stderr", data);
        },
      });

      executeCommandKillMap.set(toolCallId, () => handle.kill());

      const onTimeout = () => {
        timedOut = true;
        updateLiveState(toolCallId, (state) => ({
          ...state,
          timedOut: true,
          status: state.status === "completed" ? state.status : "stopping",
        }));
        void handle.kill();
      };
      const timeoutId = timeoutMs === undefined ? undefined : setTimeout(onTimeout, timeoutMs);

      const getOutput = (): ExecuteCommandOutput => ({
        stdout,
        stderr,
        exitCode,
        signal,
        timedOut,
        ...(getLiveState(toolCallId)?.stopRequested && { stopped: true }),
        ...(error && { error }),
      });

      result
        .then((r) => {
          exitCode = r.exitCode;
          signal = r.signal;
        })
        .catch((err: unknown) => {
          logger.error("Command failed to run", err);
          error = err instanceof Error ? err.message : String(err);
        })
        .finally(() => {
          done = true;
          flush();
          const endedAt = Date.now();
          updateLiveState(toolCallId, (state) => ({
            ...state,
            endedAt,
            status: "completed",
            exitCode,
            signal,
            timedOut,
            error,
          }));
          const output = getOutput();
          finishBackgroundTask(toolCallId, {
            output,
            text: JSON.stringify(output),
            wasStopped: output.stopped === true,
          });
          pruneLiveState(toolCallId);
          clearTimeout(timeoutId);
          abortSignal?.removeEventListener("abort", onAbort);
          executeCommandKillMap.delete(toolCallId);
          executeCommandWakeMap.delete(toolCallId);
          wake();
        });

      executeCommandWakeMap.set(toolCallId, wake);

      while (!done) {
        if (controller.signal.aborted) {
          throw createAbortError();
        }

        const liveState = getLiveState(toolCallId);
        if (liveState?.stopRequested) {
          yield getOutput();
          return;
        }

        if (liveState?.isBackground && backgroundChatId) {
          const movedByUser = !startInBackground;
          const willNotify = movedByUser || input.notifyWhenDone !== false;
          abortSignal?.removeEventListener("abort", onAbort);
          if (movedByUser) clearTimeout(timeoutId);
          startBackgroundTask({
            chatId: backgroundChatId,
            id: toolCallId,
            kind: "command",
            title: input.actionLabel?.trim() || input.command,
            startedAt,
            willNotify,
            read: () => JSON.stringify(getOutput()),
            stop: () => stopExecuteCommand(toolCallId),
            onRemove: () => {
              updateLiveState(toolCallId, (state) => ({ ...state, isBackground: false }));
              pruneLiveState(toolCallId);
            },
          });
          yield {
            ...getOutput(),
            background: { willNotify, ...(movedByUser && { movedByUser }) },
          };
          return;
        }

        if (hasNewOutput) {
          hasNewOutput = false;
          yield getOutput();
          continue;
        }

        await raceWithAbort(
          new Promise<void>((resolve) => {
            resolveWait = resolve;
          }),
          abortSignal,
        );
      }

      if (controller.signal.aborted) {
        throw createAbortError();
      }

      logger.verbose("Command executed:", {
        exitCode,
        stdoutLen: stdout.length,
        stderrLen: stderr.length,
      });

      yield getOutput();
    },
  });
};
