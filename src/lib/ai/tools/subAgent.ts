import type { Context, Tool, ToolExecutionOptions } from "@ai-sdk/provider-utils";
import {
  convertToModelMessages,
  extractReasoningMiddleware,
  generateId,
  type LanguageModel,
  type LanguageModelUsage,
  readUIMessageStream,
  isStepCount,
  streamText,
  toUIMessageStream,
  type ToolSet,
  type UIMessage,
  wrapLanguageModel,
} from "ai";
import fuzzysort from "fuzzysort";
import { z } from "zod";

import {
  getReasoningEffort,
  getToolCallConcurrency,
  type ModelConfig,
  type ModelData,
} from "@/hooks/ai/use-model-catalog";
import { getPromptCachingOptions } from "@/lib/ai/prompt-caching";
import { getAgentOneRequestHeaders } from "@/lib/ai/providers/agent-one-headers";
import { prepareToolCatalog } from "@/lib/ai/tool-catalog";
import { toolApproval } from "@/lib/ai/tools/approval";
import type { AutoModeToolApproval } from "@/lib/ai/tools/auto-mode";
import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

const SUBAGENT_TOOL_NAME = "subAgent";
const DEFAULT_SUBAGENT_MAX_STEPS = 20;
const MAX_SUGGESTED_MODELS = 20;
const LIVE_STATE_EMIT_INTERVAL_MS = 100;

export interface SubAgentToolConfig {
  requiresApproval: boolean;
}

export interface SubAgentInput {
  task: string;
  model?: string;
  maxSteps?: number;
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
  status: "running" | "waiting-approval" | "completed";
  message: UIMessage | null;
  pendingApprovalIds: string[];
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
};

export type SubAgentOutput = NestedStreamingOutput | NestedCompleteOutput;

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
const subAgentApprovalWaiters = new Map<
  string,
  {
    resolve: (response: ApprovalResponse) => void;
    reject: (error: Error) => void;
  }
>();

function buildSubAgentInstructions(systemPrompt: string, supportsTools: boolean): string {
  const toolInstructions = supportsTools
    ? "Use the available tools when helpful. You have the same tool permissions as the main agent, except you cannot spawn more subagents."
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

function pruneLiveState(toolCallId: string) {
  if (
    subAgentLiveStateMap.get(toolCallId)?.status === "completed" &&
    !subAgentListenersMap.has(toolCallId)
  ) {
    subAgentLiveStateMap.delete(toolCallId);
  }
}

export function getSubAgentLiveState(toolCallId: string) {
  return subAgentLiveStateMap.get(toolCallId) ?? null;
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

function waitForApprovalResponse(
  approvalId: string,
  abortSignal?: AbortSignal,
): Promise<ApprovalResponse> {
  if (subAgentApprovalWaiters.has(approvalId)) {
    throw new Error(`Approval ${approvalId} is already pending.`);
  }

  return new Promise<ApprovalResponse>((resolve, reject) => {
    const waiter = {
      resolve: (response: ApprovalResponse) => {
        subAgentApprovalWaiters.delete(approvalId);
        resolve(response);
      },
      reject: (error: Error) => {
        subAgentApprovalWaiters.delete(approvalId);
        reject(error);
      },
    };

    subAgentApprovalWaiters.set(approvalId, waiter);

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

function patchApprovalResponses(message: UIMessage, responses: Map<string, ApprovalResponse>) {
  return {
    ...message,
    parts: message.parts.map((part) => {
      if (!part.type.startsWith("tool-") || !("state" in part)) {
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
  updateLiveState(toolCallId, (state) => ({
    ...state,
    message:
      state.message && state.pendingApprovalIds.includes(approvalId)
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
    output.withoutTools && WITHOUT_TOOLS_TEXT,
    output.error && `The subagent stopped because of an error: ${output.error}`,
    summary || (!output.error && NO_FINAL_RESPONSE_TEXT),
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

  const match = availableModels.find((model) => model.id === id);
  if (!match) {
    const similar = fuzzysort
      .go(id, availableModels, { keys: ["id", "name"], limit: MAX_SUGGESTED_MODELS })
      .map((result) => result.obj.id);
    throw new Error(
      similar.length > 0
        ? `There's no available model with the ID "${id}". Similar models: ${similar.join(", ")}`
        : `No available model matches "${id}". Try a shorter name, or leave out model to use the current one.`,
    );
  }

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

  const wrappedModel =
    context.extractReasoningEnabled && typeof model !== "string"
      ? wrapLanguageModel({
          model: model as Parameters<typeof wrapLanguageModel>[0]["model"],
          middleware: extractReasoningMiddleware({ tagName: "think" }),
        })
      : model;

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
      }),
      message: lastMessage?.role === "assistant" ? lastMessage : undefined,
      onError: (error) => {
        streamError = getErrorMessage(error);
      },
    })) {
      latestMessage = cloneMessage(message);
      setLiveState(toolCallId, {
        toolCallId,
        status: "running",
        message: latestMessage,
        pendingApprovalIds: [],
      });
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
      (part) =>
        part.type.startsWith("tool-") && "state" in part && part.state === "approval-requested",
    );

    if (!hasPendingApproval) {
      break;
    }

    const approvalIds = latestMessage.parts.flatMap((part) => {
      if (
        !part.type.startsWith("tool-") ||
        !("state" in part) ||
        part.state !== "approval-requested" ||
        !("approval" in part)
      ) {
        return [];
      }

      return [part.approval.id];
    });

    setLiveState(toolCallId, {
      toolCallId,
      status: "waiting-approval",
      message: latestMessage,
      pendingApprovalIds: approvalIds,
    });

    const responses = new Map(
      await Promise.all(
        approvalIds.map(
          async (approvalId) =>
            [approvalId, await waitForApprovalResponse(approvalId, abortSignal)] as const,
        ),
      ),
    );

    streamError = undefined;
    const patchedMessage = patchApprovalResponses(latestMessage, responses);
    subAgentMessages[subAgentMessages.length - 1] = patchedMessage;
    setLiveState(toolCallId, {
      toolCallId,
      status: "running",
      message: patchedMessage,
      pendingApprovalIds: [],
    });
    yield {
      kind: "streaming",
      message: patchedMessage,
    };
  }

  setLiveState(toolCallId, {
    toolCallId,
    status: "completed",
    message: finalMessage ?? null,
    pendingApprovalIds: [],
  });
  pruneLiveState(toolCallId);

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
    }),
    execute: async function* (input: SubAgentInput, options: ToolExecutionOptions<Context>) {
      logger.verbose("Executing subAgent tool with input:", input);

      setLiveState(options.toolCallId, {
        toolCallId: options.toolCallId,
        status: "running",
        message: null,
        pendingApprovalIds: [],
      });

      try {
        for await (const value of streamSubAgentRun({
          input,
          abortSignal: options.abortSignal,
          toolCallId: options.toolCallId,
          context,
        })) {
          yield value;
        }
      } finally {
        updateLiveState(options.toolCallId, (state) =>
          state.status === "completed"
            ? state
            : { ...state, status: "completed", pendingApprovalIds: [] },
        );
        pruneLiveState(options.toolCallId);
      }

      return undefined;
    },
    toModelOutput: ({ output }: { output: SubAgentOutput | undefined }) => ({
      type: "text" as const,
      value: getModelOutputText(output),
    }),
  } satisfies Tool<SubAgentInput, SubAgentOutput | undefined>;
};

export type SubAgentTool = ReturnType<typeof createSubAgentTool>;
