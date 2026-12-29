import { isJsonObject } from "@/lib/ai/providers/parse-provider-model";
import { providerFetch } from "@/lib/ai/providers/provider-fetch";
import type { DiscoveredModel } from "@/lib/ai/providers/provider-models";

function getContextWindow(details: Record<string, unknown>) {
  const configured =
    typeof details.parameters === "string"
      ? Number(/^num_ctx\s+(\d+)/m.exec(details.parameters)?.[1])
      : 0;
  if (configured) return configured;

  const info = isJsonObject(details.model_info) ? details.model_info : {};
  const length = Object.entries(info).find(([key]) => key.endsWith(".context_length"))?.[1];
  return typeof length === "number" && length > 0 ? length : undefined;
}

export async function fetchOllamaModelDetails(
  models: DiscoveredModel[],
  baseUrl: string,
  headers: Record<string, string>,
): Promise<DiscoveredModel[]> {
  const url = `${baseUrl.replace(/\/+$/, "").replace(/\/v1$/, "")}/api/show`;

  return Promise.all(
    models.map(async ({ id }) => {
      const response = await providerFetch(url, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ model: id }),
      });
      const details: unknown = response.ok ? await response.json() : undefined;
      if (!isJsonObject(details)) return { id };

      const capabilities = Array.isArray(details.capabilities) ? details.capabilities : undefined;
      return {
        id,
        supportsText: capabilities?.includes("completion"),
        supportsTools: capabilities?.includes("tools"),
        supportsImageInput: capabilities?.includes("vision"),
        supportsReasoning: capabilities?.includes("thinking"),
        contextWindow: getContextWindow(details),
      };
    }),
  );
}
