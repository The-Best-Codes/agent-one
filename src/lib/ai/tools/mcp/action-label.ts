import { asSchema, jsonSchema, type JSONSchema7, type Tool } from "ai";

export const ACTION_LABEL_KEY = "actionLabel";

export interface ToolDisplayLabels {
  loadingTitle?: string;
  completedTitle?: string;
  errorTitle?: string;
}

const ACTION_LABEL_PROPERTY: JSONSchema7 = {
  type: "string",
  description:
    'A few words telling the user what this call does, starting with a verb, e.g. "Search Linear for open bugs". Shown to the user in place of the tool name. Not sent to the tool.',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function addActionLabelProperty(schema: JSONSchema7): JSONSchema7 {
  const properties = schema.properties ?? {};
  if (ACTION_LABEL_KEY in properties) return schema;
  return {
    ...schema,
    properties: { [ACTION_LABEL_KEY]: ACTION_LABEL_PROPERTY, ...properties },
    required: [ACTION_LABEL_KEY, ...(schema.required ?? [])],
  };
}

export function splitActionLabel(input: unknown): { label?: string; input: unknown } {
  if (!isRecord(input) || !(ACTION_LABEL_KEY in input)) return { input };
  const { [ACTION_LABEL_KEY]: label, ...rest } = input;
  return {
    label: typeof label === "string" && label.trim() ? label.trim() : undefined,
    input: rest,
  };
}

export function withActionLabel(tool: Tool<unknown, unknown>): Tool<unknown, unknown> {
  const schema = asSchema(tool.inputSchema);
  let hasOwnActionLabel = false;

  const inputSchema = jsonSchema(async () => {
    const original = await schema.jsonSchema;
    hasOwnActionLabel = ACTION_LABEL_KEY in (original.properties ?? {});
    return addActionLabelProperty(original);
  });

  if (!tool.execute) return { ...tool, inputSchema };

  return {
    ...tool,
    inputSchema,
    execute: (input, options) =>
      tool.execute!(hasOwnActionLabel ? input : splitActionLabel(input).input, options),
  };
}

export function getActionLabels(input: unknown): ToolDisplayLabels | null {
  const { label } = splitActionLabel(input);
  if (!label) return null;
  return { loadingTitle: label, completedTitle: label, errorTitle: label };
}
