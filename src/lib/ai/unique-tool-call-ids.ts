import { generateId, type LanguageModel, wrapLanguageModel } from "ai";

type WrapOptions = Parameters<typeof wrapLanguageModel>[0];
type Middleware = Extract<WrapOptions["middleware"], { wrapStream?: unknown }>;

const UNIQUE_SUFFIX = "__a1_";
const UNIQUE_SUFFIX_PATTERN = /__a1_[A-Za-z0-9]+$/;

const uniqueToolCallIdsMiddleware: Middleware = {
  specificationVersion: "v4",
  transformParams: async ({ params }) => ({
    ...params,
    prompt: params.prompt.map((message) => {
      if (typeof message.content === "string") return message;
      return {
        ...message,
        content: message.content.map((part) =>
          "toolCallId" in part
            ? { ...part, toolCallId: part.toolCallId.replace(UNIQUE_SUFFIX_PATTERN, "") }
            : part,
        ),
      } as typeof message;
    }),
  }),
  wrapStream: async ({ doStream }) => {
    const { stream, ...rest } = await doStream();
    const uniqueIds = new Map<string, string>();
    const getUniqueId = (id: string) => {
      const uniqueId = uniqueIds.get(id) ?? `${id}${UNIQUE_SUFFIX}${generateId()}`;
      uniqueIds.set(id, uniqueId);
      return uniqueId;
    };

    return {
      ...rest,
      stream: stream.pipeThrough(
        new TransformStream({
          transform: (chunk, controller) => {
            switch (chunk.type) {
              case "tool-input-start":
                controller.enqueue(
                  chunk.providerExecuted ? chunk : { ...chunk, id: getUniqueId(chunk.id) },
                );
                break;
              case "tool-input-delta":
              case "tool-input-end":
                controller.enqueue({ ...chunk, id: uniqueIds.get(chunk.id) ?? chunk.id });
                break;
              case "tool-call":
                controller.enqueue(
                  chunk.providerExecuted
                    ? chunk
                    : { ...chunk, toolCallId: getUniqueId(chunk.toolCallId) },
                );
                break;
              default:
                controller.enqueue(chunk);
            }
          },
        }),
      ),
    };
  },
};

export function withUniqueToolCallIds(model: LanguageModel): LanguageModel {
  if (typeof model === "string") return model;
  return wrapLanguageModel({
    model: model as WrapOptions["model"],
    middleware: uniqueToolCallIdsMiddleware,
  });
}
