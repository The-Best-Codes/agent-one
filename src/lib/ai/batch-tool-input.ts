import type { UIMessageChunk } from "ai";

type ToolInputDelta = Extract<UIMessageChunk, { type: "tool-input-delta" }>;

const TOOL_INPUT_BATCH_MS = 100;

export function batchToolInput(): TransformStream<UIMessageChunk, UIMessageChunk> {
  const pendingDeltas = new Map<string, ToolInputDelta>();
  let lastFlushedAt = -Infinity;

  const flush = (controller: TransformStreamDefaultController<UIMessageChunk>) => {
    if (pendingDeltas.size === 0) return;
    for (const delta of pendingDeltas.values()) controller.enqueue(delta);
    pendingDeltas.clear();
    lastFlushedAt = performance.now();
  };

  return new TransformStream({
    transform: (chunk, controller) => {
      if (chunk.type !== "tool-input-delta") {
        flush(controller);
        controller.enqueue(chunk);
        return;
      }

      const pending = pendingDeltas.get(chunk.toolCallId);
      pendingDeltas.set(chunk.toolCallId, {
        ...chunk,
        inputTextDelta: (pending?.inputTextDelta ?? "") + chunk.inputTextDelta,
      });
      if (performance.now() - lastFlushedAt >= TOOL_INPUT_BATCH_MS) flush(controller);
    },
    flush,
  });
}
