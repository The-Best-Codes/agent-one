import type { McpServerConfig } from "@/lib/settings/types";

type InstallFieldKind = "env" | "header" | "variable";

const STDIO_RUNTIME_WHITELIST = new Set([
  "npx",
  "bunx",
  "uvx",
  "pipx",
  "pip",
  "uv",
  "docker",
  "podman",
  "node",
  "bun",
  "python",
  "python3",
  "dnx",
  "dotnet",
]);

export function getStdioRuntimeCommand(command: string): string | undefined {
  const [first] = command.trim().split(/\s+/);
  return first && STDIO_RUNTIME_WHITELIST.has(first) ? first : undefined;
}

export interface ExtensionInstallField {
  id: string;
  kind: InstallFieldKind;
  key: string;
  label: string;
  description?: string;
  required: boolean;
  secret: boolean;
  defaultValue: string;
  placeholder?: string;
  choices?: string[];
  options?: { value: string; label: string; description?: string }[];
  pattern?: string;
  helpUrl?: string;
  picker?: "directory" | "file";
  multiple?: boolean;
}

export interface ExtensionInstallTemplate {
  id: string;
  type: "stdio" | "http";
  label: string;
  runtimeHint?: string;
  commandTemplate?: string;
  urlTemplate?: string;
  envDefaults: Record<string, string>;
  headerDefaults: Record<string, string>;
  fields: ExtensionInstallField[];
}

interface ExtensionInstallSubmission {
  name: string;
  timeoutSec: number;
  requiresApproval: boolean;
  fieldValues: Record<string, string>;
  command?: string;
  url?: string;
}

export type ExtensionInstallResult =
  | {
      type: "stdio";
      name: string;
      command: string;
      env: Record<string, string>;
      timeoutSec: number;
      requiresApproval: boolean;
    }
  | {
      type: "http";
      name: string;
      url: string;
      headers: Record<string, string>;
      timeoutSec: number;
      requiresApproval: boolean;
    };

const PLACEHOLDER = /\{([a-zA-Z_][a-zA-Z0-9_-]*)\}/y;
const ALL_PLACEHOLDERS = new RegExp(PLACEHOLDER.source, "g");

function resolveTemplate(template: string, values: Record<string, string>): string {
  return template.replace(ALL_PLACEHOLDERS, (full, key) => {
    const value = values[key];
    return value === undefined ? full : value;
  });
}

export type CommandShell = "posix" | "cmd";

type QuoteState = "none" | "single" | "double";

const POSIX_SAFE_VALUE = /^[A-Za-z0-9_@%+=:,./-]+$/;
const CMD_SAFE_VALUE = /^[A-Za-z0-9_@+=:,./\\-]+$/;

export function getCommandValueError(value: string, shell: CommandShell): string | undefined {
  if (shell === "cmd" && /["\r\n]/.test(value)) {
    return "Double quotes and line breaks aren't supported here on Windows.";
  }
  return undefined;
}

export function getCommandPlaceholderKeys(command: string): Set<string> {
  return new Set(Array.from(command.matchAll(ALL_PLACEHOLDERS), (match) => match[1]));
}

function quotePosixValue(value: string, state: QuoteState, atWordStart: boolean): string {
  if (state === "single") return value.replace(/'/g, `'\\''`);
  if (state === "double") return value.replace(/[\\"$`]/g, "\\$&");
  if (atWordStart && value === "~") return value;
  if (atWordStart && value.startsWith("~/")) {
    return `~/${quotePosixValue(value.slice(2), state, false)}`;
  }
  if (!value || (POSIX_SAFE_VALUE.test(value) && !value.startsWith("="))) return value;
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function quoteCmdValue(value: string, state: QuoteState, nextChar: string | undefined): string {
  const doubleTrailingBackslashes = (text: string) => text.replace(/(\\+)$/, "$1$1");
  if (state === "double") return nextChar === '"' ? doubleTrailingBackslashes(value) : value;
  if (!value || (CMD_SAFE_VALUE.test(value) && !value.endsWith("\\"))) return value;
  return `"${doubleTrailingBackslashes(value)}"`;
}

function nextCharAfterEmptyValues(
  template: string,
  index: number,
  values: Record<string, string>,
): string | undefined {
  let position = index;
  for (;;) {
    PLACEHOLDER.lastIndex = position;
    const match = PLACEHOLDER.exec(template);
    if (!match || values[match[1]] !== "") return template[position];
    position += match[0].length;
  }
}

export function resolveCommandTemplate(
  template: string,
  values: Record<string, string>,
  shell: CommandShell,
): string {
  let result = "";
  let state: QuoteState = "none";
  let index = 0;

  while (index < template.length) {
    PLACEHOLDER.lastIndex = index;
    const match = PLACEHOLDER.exec(template);
    if (match) {
      const end = index + match[0].length;
      const raw = values[match[1]];
      const value = state === "none" ? raw?.trim() : raw;
      result +=
        value === undefined
          ? match[0]
          : shell === "cmd"
            ? quoteCmdValue(value, state, nextCharAfterEmptyValues(template, end, values))
            : quotePosixValue(
                value,
                state,
                result === "" || (/[ \t]$/.test(result) && !/\\[ \t]$/.test(result)),
              );
      index = end;
      continue;
    }

    const char = template[index];
    result += char;
    index += 1;

    if (shell === "cmd") {
      if (char === '"') state = state === "double" ? "none" : "double";
    } else if (state === "single") {
      if (char === "'") state = "none";
    } else if (char === "\\") {
      const next = template[index];
      if (next !== undefined) {
        result += next;
        index += 1;
      }
    } else if (char === "'" && state === "none") {
      state = "single";
    } else if (char === '"') {
      state = state === "double" ? "none" : "double";
    }
  }

  return result;
}

function expandMultipleValues(
  template: string,
  fields: ExtensionInstallField[],
  values: Record<string, string>,
): string {
  let result = template;
  for (const field of fields) {
    if (!field.multiple) continue;
    const items = (values[field.key] ?? "")
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean);
    let prefix = `${field.key}__`;
    while (
      Object.keys(values).some((key) => key.startsWith(prefix)) ||
      result.includes(`{${prefix}`)
    ) {
      prefix += "_";
    }
    items.forEach((item, index) => {
      values[`${prefix}${index}`] = item;
    });
    values[field.key] = items.join(",");
    result = result.replace(
      new RegExp(`(^|\\s)(['"])\\{${field.key}\\}\\2(?=\\s|$)`, "g"),
      (_match, lead: string, quote: string) =>
        items.length
          ? lead + items.map((_, index) => `${quote}{${prefix}${index}}${quote}`).join(" ")
          : "",
    );
  }
  return result;
}

export function getTemplateKeys(template: ExtensionInstallTemplate): string[] {
  return [
    ...new Set([
      ...Object.keys(template.type === "stdio" ? template.envDefaults : template.headerDefaults),
      ...template.fields
        .filter((field) => field.kind === (template.type === "stdio" ? "env" : "header"))
        .map((field) => field.key),
    ]),
  ];
}

export function keepCustomValues(
  ownedKeys: string[],
  previous: Record<string, string>,
  next: Record<string, string>,
): Record<string, string> {
  const owned = new Set(ownedKeys);
  return {
    ...Object.fromEntries(Object.entries(previous).filter(([key]) => !owned.has(key))),
    ...next,
  };
}

export function keepEditedValues(
  previous: Record<string, string>,
  original: Record<string, string> = {},
  next: Record<string, string>,
): Record<string, string> {
  return {
    ...Object.fromEntries(
      Object.entries(next).filter(
        ([key]) => Object.hasOwn(previous, key) || !Object.hasOwn(original, key),
      ),
    ),
    ...Object.fromEntries(
      Object.entries(previous).filter(([key, value]) => value !== original[key]),
    ),
  };
}

export function getInstalledValues(server: McpServerConfig, templates: ExtensionInstallTemplate[]) {
  const kind = server.type === "stdio" ? "env" : "header";
  const current = server.type === "stdio" ? server.env : server.headers;
  const fieldValues: Record<string, string> = {};
  for (const field of templates.flatMap((template) => template.fields)) {
    const fromConfig =
      field.kind === kind &&
      (Object.hasOwn(current, field.key) || server.installTemplate?.keys.includes(field.key));
    const value = fromConfig ? (current[field.key] ?? "") : server.installValues?.[field.id];
    if (value !== undefined) fieldValues[field.id] = value;
  }
  return {
    name: server.name,
    timeoutSec: server.timeoutMs / 1000,
    requiresApproval: server.requiresApproval,
    fieldValues,
  };
}

export function createServerFromInstall(
  template: ExtensionInstallTemplate,
  submission: ExtensionInstallSubmission,
  shell: CommandShell,
): ExtensionInstallResult | null {
  const install = template;
  const values: Record<string, string> = Object.create(null);

  for (const field of install.fields) {
    const submitted = submission.fieldValues[field.id];
    values[field.key] = submitted ?? field.defaultValue;
  }

  const resolveConfigValue = (rawValue: string): string => {
    return resolveTemplate(rawValue, values);
  };

  if (install.type === "stdio") {
    const commandTemplate = expandMultipleValues(
      submission.command ?? install.commandTemplate ?? "",
      install.fields,
      values,
    );
    const command = resolveCommandTemplate(commandTemplate, values, shell).trim();
    if (!command) {
      return null;
    }

    const env: Record<string, string> = {};
    for (const [key, value] of Object.entries(install.envDefaults)) {
      const resolved = resolveConfigValue(value).trim();
      if (resolved) {
        env[key] = resolved;
      }
    }

    for (const field of install.fields) {
      if (field.kind !== "env") {
        continue;
      }

      const resolved = resolveConfigValue(values[field.key] ?? "").trim();
      if (resolved) {
        env[field.key] = resolved;
      } else {
        delete env[field.key];
      }
    }

    return {
      type: "stdio",
      name: submission.name.trim(),
      command,
      env,
      timeoutSec: submission.timeoutSec,
      requiresApproval: submission.requiresApproval,
    };
  }

  const urlTemplate = submission.url ?? install.urlTemplate ?? "";
  const url = resolveConfigValue(urlTemplate).trim();
  if (!url) {
    return null;
  }

  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(install.headerDefaults)) {
    const resolved = resolveConfigValue(value).trim();
    if (resolved) {
      headers[key] = resolved;
    }
  }

  for (const field of install.fields) {
    if (field.kind !== "header") {
      continue;
    }

    const resolved = resolveConfigValue(values[field.key] ?? "").trim();
    if (resolved) {
      headers[field.key] = resolved;
    } else {
      delete headers[field.key];
    }
  }

  return {
    type: "http",
    name: submission.name.trim(),
    url,
    headers,
    timeoutSec: submission.timeoutSec,
    requiresApproval: submission.requiresApproval,
  };
}
