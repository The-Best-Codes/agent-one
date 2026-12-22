import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { join, sep } from "@tauri-apps/api/path";
import { readDir, readTextFile, stat } from "@tauri-apps/plugin-fs";
import { platform } from "@tauri-apps/plugin-os";
import { z } from "zod";

import { formatCount } from "@/lib/intl";
import type { InstalledPlugin } from "@/lib/jotai/plugin-atoms";
import type { McpServerConfig } from "@/lib/settings/types";
import { findPluginSkills } from "@/lib/skills";

import { McpBundleError, quoteCommand } from "./mcpb";
import { getValidWebsiteUrl } from "./metadata";

const SCHEMA_BASE_URL = "https://agent-plugins.org/schemas/1.1.0";
const DEFAULT_TIMEOUT_MS = 30000;
const MAX_LISTED_FILES = 3;
const ICON_FILES = ["icon.png", "icon.svg", "icon.webp", "icon.jpg", "icon.jpeg", "icon.gif"];
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9a-z-]+$/i;
const HEADER_VALUE = /^[\t\x20-\x7e\x80-\xff]*$/;
const CLIENT_HEADERS = new Set(["accept", "content-type", "mcp-session-id", "origin"]);

const extensionsSchema = z.record(z.string(), z.record(z.string(), z.unknown())).optional();

const manifestSchema = z.object({
  $schema: z.literal(`${SCHEMA_BASE_URL}/plugin.schema.json`),
  name: z
    .string()
    .max(64)
    .regex(/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/)
    .refine((name) => !name.includes("--") && !name.includes("..")),
  displayName: z.string().optional(),
  version: z.string().optional(),
  description: z.string().optional(),
  author: z
    .strictObject({
      name: z.string().optional(),
      email: z.string().optional(),
      url: z.string().optional(),
    })
    .optional(),
  homepage: z.string().optional(),
  repository: z.string().optional(),
  license: z.string().optional(),
  privacyPolicyUrl: z.string().optional(),
  termsOfServiceUrl: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  extensions: extensionsSchema,
});

const mcpFileSchema = z.strictObject({
  $schema: z.literal(`${SCHEMA_BASE_URL}/mcp.schema.json`),
  mcpServers: z.record(z.string(), z.unknown()),
});

const remoteServerShape = {
  url: z.string().refine(isAllowedUrl),
  headers: z.record(z.string(), z.string()).refine(areValidHeaders).optional(),
  extensions: extensionsSchema,
};

const serverSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("stdio"),
    command: z
      .string()
      .min(1)
      .refine((command) => command.startsWith("./") || !/[\\/]/.test(command)),
    args: z.array(z.string()).optional(),
    env: z
      .record(z.string(), z.string())
      .refine((env) => !("PLUGIN_ROOT" in env) && !("PLUGIN_DATA" in env))
      .optional(),
    cwd: z
      .string()
      .regex(/^(\.\/|\$\{PLUGIN_(ROOT|DATA)\}(\/|$))/)
      .optional(),
    extensions: extensionsSchema,
  }),
  z.strictObject({ type: z.literal("streamable-http"), ...remoteServerShape }),
  z.strictObject({ type: z.literal("sse"), ...remoteServerShape }),
]);

type PluginManifest = z.infer<typeof manifestSchema>;
type PluginServerDefinition = Exclude<z.infer<typeof serverSchema>, { type: "sse" }>;

interface PluginPaths {
  root: string;
  data: string;
}

export interface PluginServer {
  key: string;
  definition: PluginServerDefinition;
}

export interface PluginPackage {
  stagingId: string;
  plugin: Omit<InstalledPlugin, "root" | "enabled">;
  servers: PluginServer[];
  iconFile?: string;
}

export class PluginError extends Error {}

function isAllowedUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value) || value.includes("#")) return false;
  try {
    const url = new URL(value);
    if (url.username || url.password || /^https?:\/\/[^/?]*@/i.test(value)) return false;
    return (
      url.protocol === "https:" ||
      url.hostname === "localhost" ||
      url.hostname === "[::1]" ||
      /^127(\.\d+){3}$/.test(url.hostname)
    );
  } catch {
    return false;
  }
}

function areValidHeaders(headers: Record<string, string>): boolean {
  const entries = Object.entries(headers);
  return (
    entries.every(([name, value]) => HEADER_NAME.test(name) && HEADER_VALUE.test(value)) &&
    new Set(entries.map(([name]) => name.toLowerCase())).size === entries.length
  );
}

function expandVariables(value: string, paths: PluginPaths): string {
  return value.replace(/\$\{PLUGIN_(ROOT|DATA)\}/g, (_, name: string) =>
    name === "ROOT" ? paths.root : paths.data,
  );
}

function resolveInside(base: string, relative: string): string {
  const parts: string[] = [];
  for (const part of relative.split(platform() === "windows" ? /[\\/]/ : "/")) {
    if (part === "" || part === ".") continue;
    if (part !== "..") parts.push(part);
    else if (parts.pop() === undefined) throw new PluginError("This path leaves the plugin.");
  }
  return [base, ...parts].join(sep());
}

function resolveWorkingDirectory(cwd: string | undefined, paths: PluginPaths): string {
  if (!cwd) return paths.root;
  const variable = /^\$\{PLUGIN_(ROOT|DATA)\}/.exec(cwd);
  const base = variable?.[1] === "DATA" ? paths.data : paths.root;
  return resolveInside(base, expandVariables(cwd.slice(variable?.[0].length ?? 0), paths));
}

function getConnection(definition: PluginServerDefinition, paths: PluginPaths) {
  if (definition.type === "streamable-http") {
    return {
      type: "http" as const,
      url: definition.url,
      headers: Object.fromEntries(
        Object.entries(definition.headers ?? {})
          .filter(([name]) => !CLIENT_HEADERS.has(name.toLowerCase()))
          .map(([name, value]) => [
            name.toLowerCase() === "authorization" ? "Authorization" : name,
            value,
          ]),
      ),
    };
  }
  const isWindows = platform() === "windows";
  const command = definition.command.startsWith("./")
    ? resolveInside(paths.root, definition.command)
    : definition.command;
  const line = quoteCommand(
    [command, ...(definition.args ?? []).map((arg) => expandVariables(arg, paths))],
    isWindows ? "cmd" : "posix",
  );
  return {
    type: "stdio" as const,
    command: isWindows ? line : `exec ${line}`,
    cwd: resolveWorkingDirectory(definition.cwd, paths),
    env: {
      ...Object.fromEntries(
        Object.entries(definition.env ?? {})
          .filter(([name]) => !isWindows || !/^PLUGIN_(ROOT|DATA)$/i.test(name))
          .map(([name, value]) => [name, expandVariables(value, paths)]),
      ),
      PLUGIN_ROOT: paths.root,
      PLUGIN_DATA: paths.data,
    },
  };
}

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readTextFile(path));
}

async function readManifest(path: string): Promise<{ manifest: PluginManifest; issues: string[] }> {
  const value = await readJson(path).catch(() => undefined);
  const schemaUrl = (value as { $schema?: unknown } | null | undefined)?.$schema;
  if (
    typeof schemaUrl === "string" &&
    schemaUrl !== manifestSchema.shape.$schema.value &&
    /^https:\/\/agent-plugins\.org\/schemas\/[^/]+\/plugin\.schema\.json$/.test(schemaUrl)
  ) {
    throw new PluginError(
      "This plugin was made for a version of Agent Plugins that AgentOne can't use yet.",
    );
  }
  const parsed = manifestSchema.safeParse(value);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join(".");
    throw new PluginError(
      field
        ? `This plugin's plugin.json file has a problem with "${field}".`
        : "This plugin's plugin.json file isn't valid.",
    );
  }
  const unknown = Object.keys(value as object).filter(
    (key) => !Object.hasOwn(manifestSchema.shape, key),
  );
  return {
    manifest: parsed.data,
    issues: unknown.map((key) => `Ignored an unknown setting in plugin.json: ${key}`),
  };
}

function parseServers(value: unknown, issues: string[]): PluginServer[] {
  const file = mcpFileSchema.safeParse(value);
  if (!file.success) {
    issues.push("Its extensions couldn't be loaded because mcp.json isn't valid.");
    return [];
  }
  const servers: PluginServer[] = [];
  for (const [key, entry] of Object.entries(file.data.mcpServers)) {
    const parsed = serverSchema.safeParse(entry);
    if (!parsed.success) {
      issues.push(`Skipped the extension "${key}" because its settings aren't valid.`);
      continue;
    }
    if (parsed.data.type === "sse") {
      issues.push(`Skipped the extension "${key}" because it uses an older connection type.`);
      continue;
    }
    try {
      getConnection(parsed.data, { root: "root", data: "data" });
      servers.push({ key, definition: parsed.data });
    } catch (error) {
      issues.push(
        error instanceof McpBundleError
          ? `Skipped the extension "${key}" because its launch settings aren't supported on Windows.`
          : `Skipped the extension "${key}" because it points outside the plugin.`,
      );
    }
  }
  return servers;
}

async function findIcon(dir: string): Promise<string | undefined> {
  const assets = await join(dir, "assets");
  const names = new Set(
    (await readDir(assets).catch(() => []))
      .filter((entry) => !entry.isDirectory)
      .map((e) => e.name),
  );
  for (const name of ICON_FILES) {
    if (!names.has(name)) continue;
    const image = new Image();
    image.src = convertFileSrc(await join(assets, name));
    if (
      await image.decode().then(
        () => true,
        () => false,
      )
    ) {
      return name;
    }
  }
  return undefined;
}

async function readPackage(stagingId: string, dir: string, skipped: string[]) {
  const names = new Set((await readDir(dir)).map((entry) => entry.name));
  const { manifest, issues } = await readManifest(await join(dir, "plugin.json"));
  if (skipped.length > 0) {
    issues.push(
      `Left out ${formatCount(skipped.length, { one: "file", other: "files" })} that can't be copied: ${skipped.slice(0, MAX_LISTED_FILES).join(", ")}${skipped.length > MAX_LISTED_FILES ? "..." : ""}`,
    );
  }

  let skills: InstalledPlugin["skills"] = [];
  if (names.has("skills")) {
    try {
      const found = await findPluginSkills(dir);
      skills = found.skills.map(({ name, description }) => ({ name, description }));
      issues.push(
        ...found.invalid.map((name) => `Skipped the skill "${name}" because it isn't valid.`),
      );
    } catch {
      issues.push("Its skills couldn't be loaded.");
    }
  }

  let servers: PluginServer[] = [];
  if (names.has("mcp.json")) {
    const path = await join(dir, "mcp.json");
    const isFile = await stat(path).then(
      (info) => info.isFile,
      () => false,
    );
    servers = parseServers(
      isFile ? await readJson(path).catch(() => undefined) : undefined,
      issues,
    );
  }

  if (names.has("hooks.json")) {
    issues.push("This plugin has hooks, which AgentOne doesn't support yet.");
  }

  const iconFile = names.has("assets") ? await findIcon(dir) : undefined;
  return {
    stagingId,
    iconFile,
    servers,
    plugin: {
      name: manifest.name,
      displayName: manifest.displayName?.trim() || manifest.name,
      description: manifest.description?.trim() || undefined,
      version: manifest.version || undefined,
      author: manifest.author?.name || undefined,
      websiteUrl: getValidWebsiteUrl(manifest.homepage) ?? getValidWebsiteUrl(manifest.repository),
      privacyPolicyUrl: getValidWebsiteUrl(manifest.privacyPolicyUrl),
      termsOfServiceUrl: getValidWebsiteUrl(manifest.termsOfServiceUrl),
      iconUrl: iconFile && convertFileSrc(await join(dir, "assets", iconFile)),
      skills,
      issues,
    },
  };
}

export function discardPlugin(stagingId: string): Promise<void> {
  return invoke("plugin_discard", { id: stagingId });
}

export async function preparePlugin(path: string): Promise<PluginPackage> {
  const staged = await invoke<{ id: string; dir: string; skipped: string[] }>("plugin_prepare", {
    path,
  }).catch((error: unknown) => {
    throw new PluginError(String(error));
  });
  try {
    return await readPackage(staged.id, staged.dir, staged.skipped);
  } catch (error) {
    await discardPlugin(staged.id).catch(() => undefined);
    throw error;
  }
}

export async function commitPlugin({
  stagingId,
  plugin,
  servers,
  iconFile,
}: PluginPackage): Promise<{
  plugin: Omit<InstalledPlugin, "enabled">;
  servers: McpServerConfig[];
}> {
  const paths = await invoke<PluginPaths>("plugin_commit", { id: stagingId });
  const iconUrl = iconFile && convertFileSrc(await join(paths.root, "assets", iconFile));
  return {
    plugin: { ...plugin, root: paths.root, iconUrl },
    servers: servers.map(({ key, definition }) => {
      const connection = getConnection(definition, paths);
      return {
        id: `plugin:${plugin.name}:${key}`,
        name: key,
        pluginName: plugin.name,
        enabled: true,
        timeoutMs: DEFAULT_TIMEOUT_MS,
        requiresApproval: true,
        toolApprovalOverrides: {},
        installValues: connection.type === "stdio" ? connection.env : connection.headers,
        registryMetadata: {
          displayName: key,
          description: `Part of the ${plugin.displayName} plugin.`,
          version: plugin.version ?? "",
          websiteUrl: plugin.websiteUrl,
          iconUrl,
          badges: [],
          searchText: `${key} ${plugin.displayName}`.toLowerCase(),
          transportTypes: [connection.type],
          author: plugin.author,
          reviewed: false,
        },
        ...connection,
      };
    }),
  };
}

export function removePluginFiles(name: string): Promise<void> {
  return invoke("plugin_remove", { name });
}
