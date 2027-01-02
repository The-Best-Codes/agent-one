import type { Context, Tool, ToolExecutionOptions } from "@ai-sdk/provider-utils";
import {
  convertToModelMessages,
  extractReasoningMiddleware,
  generateId,
  isToolUIPart,
  type LanguageModel,
  type LanguageModelUsage,
  readUIMessageStream,
  isStepCount,
  experimental_streamTextLowMemory as streamText,
  toUIMessageStream,
  type ToolSet,
  type UIMessage,
  wrapLanguageModel,
} from "ai";
import { atom, getDefaultStore } from "jotai";
import { z } from "zod";

import {
  getReasoningEffort,
  getToolCallConcurrency,
  type ModelConfig,
  type ModelData,
} from "@/hooks/ai/use-model-catalog";
import {
  type BackgroundRunInfo,
  finishBackgroundTask,
  getBackgroundModelOutput,
  getBackgroundTask,
  startBackgroundTask,
} from "@/lib/ai/background-tasks";
import { batchToolInput } from "@/lib/ai/batch-tool-input";
import { findAvailableModel } from "@/lib/ai/models/find-model";
import { getPromptCachingOptions } from "@/lib/ai/prompt-caching";
import { getAgentOneRequestHeaders } from "@/lib/ai/providers/agent-one-headers";
import { prepareToolCatalog } from "@/lib/ai/tool-catalog";
import { toolApproval } from "@/lib/ai/tools/approval";
import type { AutoModeToolApproval } from "@/lib/ai/tools/auto-mode";
import { withUniqueToolCallIds } from "@/lib/ai/unique-tool-call-ids";
import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

const SUBAGENT_TOOL_NAME = "subAgent";
const DEFAULT_SUBAGENT_MAX_STEPS = 20;
const LIVE_STATE_EMIT_INTERVAL_MS = 100;

export interface SubAgentToolConfig {
  requiresApproval: boolean;
}

export interface SubAgentInput {
  task: string;
  model?: string;
  maxSteps?: number;
  runInBackground?: boolean;
  notifyWhenDone?: boolean;
}

export interface SubAgentExecutionContext {
  chatId?: string;
  parentTurnId?: string;
  model: LanguageModel;
  modelId?: string;
  modelConfig: ModelConfig;
  availableModels: ModelData[];
  systemPrompt: string;
  extractReasoningEnabled: boolean;
  getTools: () => Promise<ToolSet>;
  createToolApproval?: (abortSignal?: AbortSignal) => AutoModeToolApproval;
  onUsage?: (modelId: string | undefined, usage: LanguageModelUsage) => void;
}

export interface SubAgentLiveState {
  toolCallId: string;
  startedAt: number;
  status: "running" | "waiting-approval" | "completed";
  isBackground?: boolean;
  stopRequested?: boolean;
  message: UIMessage | null;
  pendingApprovalIds: string[];
  error?: string;
}

type NestedStreamingOutput = {
  kind: "streaming";
  message: UIMessage;
};

type NestedCompleteOutput = {
  kind: "complete";
  message: UIMessage;
  error?: string;
  withoutTools?: boolean;
  stopped?: boolean;
  background?: BackgroundRunInfo;
};

type NestedBackgroundOutput = {
  kind: "background";
  message?: UIMessage;
  background: BackgroundRunInfo;
};

export type SubAgentOutput = NestedStreamingOutput | NestedCompleteOutput | NestedBackgroundOutput;

type ApprovalResponse = {
  approved: boolean;
  reason?: string;
};

const subAgentLiveStateMap = new Map<string, SubAgentLiveState>();
const subAgentListenersMap = new Map<string, Set<() => void>>();
const subAgentEmitThrottleMap = new Map<
  string,
  { lastEmitAt: number; timeoutId: ReturnType<typeof setTimeout> | null }
>();
const subAgentStopMap = new Map<string, () => Promise<void>>();
const subAgentWakeMap = new Map<string, () => void>();
export const pendingSubAgentApprovalsAtom = atom<ReadonlyMap<string, string | undefined>>(
  new Map(),
);

const subAgentApprovalWaiters = new Map<
  string,
  {
    resolve: (response: ApprovalResponse) => void;
    reject: (error: Error) => void;
  }
>();

function buildSubAgentInstructions(systemPrompt: string, supportsTools: boolean): string {
  const toolInstructions = supportsTools
    ? "Use the available tools when helpful. You have the same tool permissions as the main agent, except you cannot spawn more subagents or run commands in the background. Each command blocks you until it exits, so avoid long-running ones that would keep you from other work, and never start ones that don't exit on their own, like dev servers and watchers. If the task needs one, say so in your final response so the main agent can run it."
    : "You don't have any tools, even if the instructions above mention them. If you can't complete part of the task without tools, say so.";
  return `${systemPrompt}\n\n## Subagent Instructions\nYou are a subagent working for AgentOne. Complete the assigned task autonomously. ${toolInstructions} When you finish, provide a concise but complete summary of the outcome as your final response.`;
}

function cloneMessage(message: UIMessage): UIMessage {
  return structuredClone(message);
}

function emitLiveState(toolCallId: string) {
  const listeners = subAgentListenersMap.get(toolCallId);
  if (!listeners) {
    return;
  }

  for (const listener of listeners) {
    listener();
  }
}

function setLiveState(toolCallId: string, state: SubAgentLiveState) {
  subAgentLiveStateMap.set(toolCallId, state);

  const throttle = subAgentEmitThrottleMap.get(toolCallId);
  if (state.status !== "running") {
    if (throttle?.timeoutId) {
      clearTimeout(throttle.timeoutId);
    }
    subAgentEmitThrottleMap.delete(toolCallId);
    emitLiveState(toolCallId);
    return;
  }

  const now = Date.now();
  if (!throttle || now - throttle.lastEmitAt >= LIVE_STATE_EMIT_INTERVAL_MS) {
    if (throttle?.timeoutId) {
      clearTimeout(throttle.timeoutId);
    }
    subAgentEmitThrottleMap.set(toolCallId, {
      lastEmitAt: now,
      timeoutId: null,
    });
    emitLiveState(toolCallId);
    return;
  }

  throttle.timeoutId ??= setTimeout(
    () => {
      throttle.timeoutId = null;
      throttle.lastEmitAt = Date.now();
      emitLiveState(toolCallId);
    },
    LIVE_STATE_EMIT_INTERVAL_MS - (now - throttle.lastEmitAt),
  );
}

function updateLiveState(
  toolCallId: string,
  updater: (state: SubAgentLiveState) => SubAgentLiveState,
) {
  const current = subAgentLiveStateMap.get(toolCallId);
  if (!current) {
    return;
  }

  setLiveState(toolCallId, updater(current));
}

function patchLiveState(toolCallId: string, patch: Partial<SubAgentLiveState>) {
  updateLiveState(toolCallId, (state) => ({ ...state, ...patch }));
}

function pruneLiveState(toolCallId: string) {
  if (
    subAgentLiveStateMap.get(toolCallId)?.status === "completed" &&
    !subAgentListenersMap.has(toolCallId) &&
    !getBackgroundTask(toolCallId)
  ) {
    subAgentLiveStateMap.delete(toolCallId);
  }
}

export function getSubAgentLiveState(toolCallId: string) {
  return subAgentLiveStateMap.get(toolCallId) ?? null;
}

export function moveSubAgentToBackground(toolCallId: string) {
  updateLiveState(toolCallId, (state) =>
    state.status === "completed" || state.stopRequested ? state : { ...state, isBackground: true },
  );
  subAgentWakeMap.get(toolCallId)?.();
}

export async function stopSubAgent(toolCallId: string) {
  updateLiveState(toolCallId, (state) =>
    state.status === "completed"
      ? state
      : { ...state, stopRequested: true, pendingApprovalIds: [], status: "running" },
  );
  await subAgentStopMap.get(toolCallId)?.();
}

export function subscribeSubAgentLiveState(toolCallId: string, listener: () => void) {
  const listeners = subAgentListenersMap.get(toolCallId) ?? new Set<() => void>();
  listeners.add(listener);
  subAgentListenersMap.set(toolCallId, listeners);

  return () => {
    const current = subAgentListenersMap.get(toolCallId);
    if (!current) {
      return;
    }

    current.delete(listener);
    if (current.size === 0) {
      subAgentListenersMap.delete(toolCallId);
      pruneLiveState(toolCallId);
    }
  };
}

function updatePendingApprovals(update: (approvals: Map<string, string | undefined>) => void) {
  getDefaultStore().set(pendingSubAgentApprovalsAtom, (approvals) => {
    const next = new Map(approvals);
    update(next);
    return next;
  });
}

function waitForApprovalResponse(
  approvalId: string,
  chatId: string | undefined,
  abortSignal?: AbortSignal,
): Promise<ApprovalResponse> {
  if (subAgentApprovalWaiters.has(approvalId)) {
    throw new Error(`Approval ${approvalId} is already pending.`);
  }

  return new Promise<ApprovalResponse>((resolve, reject) => {
    const waiter = {
      resolve: (response: ApprovalResponse) => {
        subAgentApprovalWaiters.delete(approvalId);
        updatePendingApprovals((approvals) => approvals.delete(approvalId));
        resolve(response);
      },
      reject: (error: Error) => {
        subAgentApprovalWaiters.delete(approvalId);
        updatePendingApprovals((approvals) => approvals.delete(approvalId));
        reject(error);
      },
    };

    subAgentApprovalWaiters.set(approvalId, waiter);
    updatePendingApprovals((approvals) => approvals.set(approvalId, chatId));

    if (!abortSignal) {
      return;
    }

    const onAbort = () => {
      waiter.reject(new DOMException("Aborted", "AbortError"));
    };

    if (abortSignal.aborted) {
      onAbort();
      return;
    }

    abortSignal.addEventListener("abort", onAbort, { once: true });
  });
}

async function runSubAgent(
  run: AsyncGenerator<SubAgentOutput, UIMessage | undefined, undefined>,
  toolCallId: string,
  signal: AbortSignal,
  onOutput: () => void,
): Promise<SubAgentOutput | undefined> {
  const wasStopped = () =>
    signal.aborted && getSubAgentLiveState(toolCallId)?.stopRequested === true;
  let output: SubAgentOutput | undefined;

  try {
    for await (const value of run) {
      output = value;
      onOutput();
    }
  } catch (error) {
    if (!wasStopped()) throw error;
  }

  if (!wasStopped()) return output;
  return {
    kind: "complete",
    message: output?.message ?? { id: generateId(), role: "assistant", parts: [] },
    stopped: true,
  };
}

function patchApprovalResponses(message: UIMessage, responses: Map<string, ApprovalResponse>) {
  return {
    ...message,
    parts: message.parts.map((part) => {
      if (!isToolUIPart(part)) {
        return part;
      }

      if (
        part.state !== "approval-requested" ||
        !("approval" in part) ||
        !responses.has(part.approval.id)
      ) {
        return part;
      }

      const response = responses.get(part.approval.id)!;
      return {
        ...part,
        state: "approval-responded",
        approval: {
          id: part.approval.id,
          approved: response.approved,
          reason: response.reason,
        },
      };
    }),
  } satisfies UIMessage;
}

export function respondToSubAgentApproval(
  toolCallId: string,
  approvalId: string,
  approved: boolean,
  reason?: string,
) {
  if (!getSubAgentLiveState(toolCallId)?.pendingApprovalIds.includes(approvalId)) return;

  updateLiveState(toolCallId, (state) => ({
    ...state,
    message: state.message
      ? patchApprovalResponses(state.message, new Map([[approvalId, { approved, reason }]]))
      : state.message,
    pendingApprovalIds: state.pendingApprovalIds.filter((id) => id !== approvalId),
    status:
      state.pendingApprovalIds.filter((id) => id !== approvalId).length > 0
        ? "waiting-approval"
        : "running",
  }));

  subAgentApprovalWaiters.get(approvalId)?.resolve({ approved, reason });
}

const NO_FINAL_RESPONSE_TEXT = "The subagent finished without writing a final response.";
const STOPPED_TEXT = "The subagent was stopped before it finished, so its work may be incomplete.";
const WITHOUT_TOOLS_TEXT =
  "The subagent had no tools, because the model you picked doesn't support them.";

function extractSummaryText(message: UIMessage | undefined): string {
  if (!message) {
    return "";
  }

  const lastStepStart = message.parts.map((part) => part.type).lastIndexOf("step-start");
  return message.parts
    .slice(lastStepStart + 1)
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n")
    .trim();
}

function getModelOutputText(output: SubAgentOutput | undefined): string {
  const summary = extractSummaryText(output?.message);
  if (output?.kind !== "complete") return summary || NO_FINAL_RESPONSE_TEXT;

  return [
    output.stopped && STOPPED_TEXT,
    output.withoutTools && WITHOUT_TOOLS_TEXT,
    output.error && `The subagent stopped because of an error: ${output.error}`,
    summary || (!output.error && !output.stopped && NO_FINAL_RESPONSE_TEXT),
  ]
    .filter(Boolean)
    .join("\n\n");
}

function getSubAgentMaxSteps(requested: number | undefined, configured: number | undefined) {
  if (configured === undefined) {
    return requested ?? DEFAULT_SUBAGENT_MAX_STEPS;
  }
  return Math.min(requested ?? configured, configured);
}

function resolveSubAgentModel(
  requested: string | undefined,
  { availableModels, model: currentModel, modelId, modelConfig }: SubAgentExecutionContext,
) {
  const id = requested?.trim();
  const current = { model: currentModel, modelId, modelConfig, supportsTools: true };
  if (!id) return current;

  const match = findAvailableModel(id, availableModels);
  const model = match.getLanguageModel();
  if (model === currentModel) return current;

  const { maxSteps, toolCallConcurrency } = modelConfig;
  const limits: ModelConfig = { maxSteps, toolCallConcurrency };
  return { model, modelId: match.id, modelConfig: limits, supportsTools: match.supportsToolUse };
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === "string" ? error : JSON.stringify(error);
}

function excludeSubAgentTool(tools: ToolSet): ToolSet {
  return Object.fromEntries(Object.entries(tools).filter(([name]) => name !== SUBAGENT_TOOL_NAME));
}

async function* streamSubAgentRun({
  input: { task, model: requestedModel, maxSteps },
  abortSignal,
  toolCallId,
  context,
}: {
  input: SubAgentInput;
  abortSignal?: AbortSignal;
  toolCallId: string;
  context: SubAgentExecutionContext;
}): AsyncGenerator<SubAgentOutput, UIMessage | undefined, undefined> {
  const { model, modelId, modelConfig, supportsTools } = resolveSubAgentModel(
    requestedModel,
    context,
  );
  const tools = supportsTools ? excludeSubAgentTool(await context.getTools()) : {};
  const subAgentMessages: UIMessage[] = [
    { id: generateId(), role: "user", parts: [{ type: "text", text: task }] },
  ];
  let streamError: string | undefined;
  let finalMessage: UIMessage | undefined;
  const subAgentToolApproval = context.createToolApproval?.(abortSignal) ?? toolApproval;

  const wrappedModel = withUniqueToolCallIds(
    context.extractReasoningEnabled && typeof model !== "string"
      ? wrapLanguageModel({
          model: model as Parameters<typeof wrapLanguageModel>[0]["model"],
          middleware: extractReasoningMiddleware({ tagName: "think" }),
        })
      : model,
  );

  while (true) {
    abortSignal?.throwIfAborted();

    const toolCatalog = prepareToolCatalog(tools, subAgentMessages);
    const promptMessages = await convertToModelMessages(subAgentMessages, {
      tools: toolCatalog.tools,
      ignoreIncompleteToolCalls: true,
    });
    const lastMessage = subAgentMessages.at(-1);

    const result = streamText({
      model: wrappedModel,
      temperature: modelConfig.temperature,
      maxOutputTokens: modelConfig.maxTokens,
      topP: modelConfig.topP,
      topK: modelConfig.topK,
      frequencyPenalty: modelConfig.frequencyPenalty,
      presencePenalty: modelConfig.presencePenalty,
      seed: modelConfig.seed,
      reasoning: getReasoningEffort(modelConfig),
      providerOptions: getPromptCachingOptions(modelId),
      messages: promptMessages,
      abortSignal,
      headers: getAgentOneRequestHeaders(wrappedModel, {
        type: "sub-agent",
        chatId: context.chatId,
        parentTurnId: context.parentTurnId,
      }),
      tools: toolCatalog.tools,
      toolApproval: subAgentToolApproval,
      toolChoice: "auto",
      stopWhen: isStepCount(getSubAgentMaxSteps(maxSteps, modelConfig.maxSteps)),
      toolCallConcurrency: getToolCallConcurrency(modelConfig),
      instructions: buildSubAgentInstructions(context.systemPrompt, supportsTools),
      prepareStep: () => ({ activeTools: toolCatalog.getActiveTools() }),
      onStepEnd: ({ usage }) => context.onUsage?.(modelId, usage),
    });

    let latestMessage: UIMessage | undefined;

    for await (const message of readUIMessageStream({
      stream: toUIMessageStream({
        stream: result.stream,
        tools: toolCatalog.tools,
        onError: getErrorMessage,
        redactToolErrors: false,
      }).pipeThrough(batchToolInput()),
      message: lastMessage?.role === "assistant" ? lastMessage : undefined,
      onError: (error) => {
        streamError = getErrorMessage(error);
      },
    })) {
      latestMessage = cloneMessage(message);
      patchLiveState(toolCallId, { status: "running", message: latestMessage });
      yield {
        kind: "streaming",
        message: latestMessage,
      };
    }

    if (streamError && !latestMessage?.parts.some((part) => part.type !== "step-start")) {
      throw new Error(streamError);
    }

    if (!latestMessage) {
      break;
    }

    if (lastMessage?.role === "assistant" && lastMessage.id === latestMessage.id) {
      subAgentMessages[subAgentMessages.length - 1] = latestMessage;
    } else {
      subAgentMessages.push(latestMessage);
    }

    finalMessage = latestMessage;

    const hasPendingApproval = latestMessage.parts.some(
      (part) => isToolUIPart(part) && part.state === "approval-requested",
    );

    if (!hasPendingApproval) {
      break;
    }

    const approvalIds = latestMessage.parts.flatMap((part) => {
      if (!isToolUIPart(part) || part.state !== "approval-requested" || !("approval" in part)) {
        return [];
      }

      return [part.approval.id];
    });

    patchLiveState(toolCallId, {
      status: "waiting-approval",
      message: latestMessage,
      pendingApprovalIds: approvalIds,
    });

    const responses = new Map(
      await Promise.all(
        approvalIds.map(
          async (approvalId) =>
            [
              approvalId,
              await waitForApprovalResponse(approvalId, context.chatId, abortSignal),
            ] as const,
        ),
      ),
    );

    streamError = undefined;
    const patchedMessage = patchApprovalResponses(latestMessage, responses);
    subAgentMessages[subAgentMessages.length - 1] = patchedMessage;
    patchLiveState(toolCallId, {
      status: "running",
      message: patchedMessage,
      pendingApprovalIds: [],
    });
    yield {
      kind: "streaming",
      message: patchedMessage,
    };
  }

  if (finalMessage) {
    yield {
      kind: "complete",
      message: finalMessage,
      error: streamError,
      withoutTools: !supportsTools || undefined,
    };
  }

  return finalMessage;
}

export const createSubAgentTool = (context: SubAgentExecutionContext) => {
  return {
    description:
      "Spawn a subagent to work on a focused task. The subagent starts fresh and cannot see this conversation, so include all the context it needs in the task. It can use the same tools as you, except it cannot spawn more subagents.",
    inputSchema: z.object({
      task: z
        .string()
        .min(1)
        .describe("The task for the subagent to complete, with all the context it needs"),
      model: z
        .string()
        .optional()
        .describe(
          "The ID of the model the subagent uses. Defaults to this chat's model. If you don't know a model's ID, enter its name to get a list of similar IDs.",
        ),
      maxSteps: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe(
          `The maximum number of steps the subagent can take. Defaults to ${DEFAULT_SUBAGENT_MAX_STEPS}. Raise it for long tasks that need many tool calls.`,
        ),
      runInBackground: z
        .boolean()
        .optional()
        .describe(
          "Run the subagent in the background and continue right away. Use this when you have other work to do, or the user shouldn't have to wait for it.",
        ),
      notifyWhenDone: z
        .boolean()
        .optional()
        .describe(
          "Whether you get an automatic message with the result when a background subagent finishes, so you can follow up. Defaults to true.",
        ),
    }),
    execute: async function* (input: SubAgentInput, options: ToolExecutionOptions<Context>) {
      logger.verbose("Executing subAgent tool with input:", input);

      const { toolCallId, abortSignal } = options;
      const startedAt = Date.now();
      const controller = new AbortController();
      const onAbort = () => controller.abort(abortSignal?.reason);
      if (abortSignal?.aborted) onAbort();
      abortSignal?.addEventListener("abort", onAbort, { once: true });

      let hasNewOutput = false;
      let resolveWait: (() => void) | undefined;
      const wake = () => {
        resolveWait?.();
        resolveWait = undefined;
      };

      setLiveState(toolCallId, {
        toolCallId,
        startedAt,
        status: "running",
        isBackground: input.runInBackground === true && context.chatId !== undefined,
        message: null,
        pendingApprovalIds: [],
      });
      subAgentStopMap.set(toolCallId, () => {
        controller.abort();
        return finished;
      });
      subAgentWakeMap.set(toolCallId, wake);

      let result: { output?: SubAgentOutput; error?: unknown } | undefined;
      const finished = runSubAgent(
        streamSubAgentRun({ input, abortSignal: controller.signal, toolCallId, context }),
        toolCallId,
        controller.signal,
        () => {
          hasNewOutput = true;
          wake();
        },
      )
        .then(
          (output) => {
            result = { output };
          },
          (error: unknown) => {
            result = { error };
          },
        )
        .finally(() => {
          abortSignal?.removeEventListener("abort", onAbort);
          subAgentStopMap.delete(toolCallId);
          subAgentWakeMap.delete(toolCallId);
          const message = getSubAgentLiveState(toolCallId)?.message;
          const output: SubAgentOutput = result?.output ?? {
            kind: "complete",
            message: message ?? { id: generateId(), role: "assistant", parts: [] },
            error: result?.error === undefined ? undefined : getErrorMessage(result.error),
          };
          patchLiveState(toolCallId, {
            status: "completed",
            message: result?.output?.message ?? message ?? null,
            pendingApprovalIds: [],
            error: output.kind === "complete" ? output.error : undefined,
          });
          finishBackgroundTask(toolCallId, {
            output,
            text: getModelOutputText(output),
            wasStopped: output.kind === "complete" && output.stopped === true,
          });
          pruneLiveState(toolCallId);
          wake();
        });

      while (!result) {
        if (getSubAgentLiveState(toolCallId)?.isBackground && context.chatId) {
          const movedByUser = input.runInBackground !== true;
          const willNotify = movedByUser || input.notifyWhenDone !== false;
          abortSignal?.removeEventListener("abort", onAbort);
          startBackgroundTask({
            chatId: context.chatId,
            id: toolCallId,
            kind: "subagent",
            title: input.task,
            startedAt,
            willNotify,
            read: () => {
              const summary = extractSummaryText(
                getSubAgentLiveState(toolCallId)?.message ?? undefined,
              );
              return summary || "The subagent hasn't written anything yet.";
            },
            stop: () => stopSubAgent(toolCallId),
            onRemove: () => pruneLiveState(toolCallId),
          });
          yield {
            kind: "background",
            message: getSubAgentLiveState(toolCallId)?.message ?? undefined,
            background: { willNotify, ...(movedByUser && { movedByUser }) },
          } satisfies SubAgentOutput;
          return undefined;
        }

        if (hasNewOutput) {
          hasNewOutput = false;
          const message = getSubAgentLiveState(toolCallId)?.message;
          if (message) {
            yield { kind: "streaming", message } satisfies SubAgentOutput;
          }
          continue;
        }

        await new Promise<void>((resolve) => {
          resolveWait = resolve;
        });
      }

      await finished;
      if (result.error !== undefined) throw result.error;
      if (result.output) yield result.output;

      return undefined;
    },
    toModelOutput: ({
      output,
      toolCallId,
    }: {
      output: SubAgentOutput | undefined;
      toolCallId: string;
    }) => ({
      type: "text" as const,
      value:
        getBackgroundModelOutput(output, toolCallId, context.chatId) ?? getModelOutputText(output),
    }),
  } satisfies Tool<SubAgentInput, SubAgentOutput | undefined>;
};

export type SubAgentTool = ReturnType<typeof createSubAgentTool>;
