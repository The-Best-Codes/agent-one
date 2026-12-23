import { isAbsolute, join } from "@tauri-apps/api/path";
import { exists, readDir, readTextFile, stat } from "@tauri-apps/plugin-fs";
import { getDefaultStore } from "jotai";
import { VFile } from "vfile";
import { matter } from "vfile-matter";
import { z } from "zod";

import { resolvePath } from "@/lib/ai/tools/utils/path";
import { collator } from "@/lib/intl";
import { globalSkillsFoldersAtom } from "@/lib/jotai/device-atoms";
import { installedPluginsAtom } from "@/lib/jotai/plugin-atoms";
import { getLogger } from "@/lib/logger";
import type { Project } from "@/lib/storage/project-storage";

const logger = getLogger(import.meta.url);

export const PROJECT_FOLDER_SKILLS_FOLDERS = [".agents/skills", ".claude/skills"];

const MAX_NAME_LENGTH = 64;
const MAX_DESCRIPTION_LENGTH = 1024;

const pluginSkillSchema = z.object({
  name: z
    .string()
    .max(MAX_NAME_LENGTH)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  description: z.string().trim().min(1).max(MAX_DESCRIPTION_LENGTH),
  license: z.string().optional(),
  compatibility: z.string().min(1).max(500).optional(),
  metadata: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.date()]))
    .optional(),
  "allowed-tools": z.string().optional(),
});

interface SkillFiles {
  name: string;
  description: string;
  folder: string;
  file: string;
}

export interface Skill extends SkillFiles {
  title: string;
  source: string;
}

export function getDefaultProjectSkillsFolders(globalFolders: string[], folder?: string): string[] {
  return folder ? [...globalFolders, ...PROJECT_FOLDER_SKILLS_FOLDERS] : globalFolders;
}

function getSkillsFolders(project: Project | undefined): string[] {
  const globalFolders = getDefaultStore().get(globalSkillsFoldersAtom);
  if (!project) return globalFolders;
  return project.skillsFolders ?? getDefaultProjectSkillsFolders(globalFolders, project.folder);
}

async function readSkill(folder: string, folderName: string): Promise<SkillFiles | undefined> {
  const file = await join(folder, "SKILL.md");
  if (!(await exists(file))) return undefined;
  const vfile = new VFile(await readTextFile(file));
  try {
    matter(vfile);
  } catch (error) {
    logger.warn(`Failed to read the frontmatter of ${file}`, error);
  }
  const { name, description } = (vfile.data.matter ?? {}) as Record<string, unknown>;
  return {
    name: (typeof name === "string" && name.trim() ? name.trim() : folderName).slice(
      0,
      MAX_NAME_LENGTH,
    ),
    description:
      typeof description === "string" ? description.trim().slice(0, MAX_DESCRIPTION_LENGTH) : "",
    folder,
    file,
  };
}

async function findSkillsInFolder(entry: string, projectFolder?: string): Promise<SkillFiles[]> {
  const root = await resolvePath(entry, projectFolder);
  if (!(await isAbsolute(root)) || !(await exists(root))) return [];
  const entries = await readDir(root);
  const skills = await Promise.all(
    entries
      .filter((entry) => (entry.isDirectory || entry.isSymlink) && !entry.name.startsWith("."))
      .map(async (entry) => {
        try {
          return await readSkill(await join(root, entry.name), entry.name);
        } catch (error) {
          logger.warn(`Failed to read skill ${entry.name} in ${root}`, error);
          return undefined;
        }
      }),
  );
  return skills.filter((skill) => skill !== undefined);
}

async function readPluginSkill(folder: string, folderName: string): Promise<SkillFiles> {
  const file = await join(folder, "SKILL.md");
  const vfile = new VFile(await readTextFile(file));
  matter(vfile);
  const { name, description } = pluginSkillSchema.parse(vfile.data.matter);
  if (name !== folderName) throw new Error(`The skill name must match its folder: ${folderName}`);
  return { name, description, folder, file };
}

export async function findPluginSkills(
  pluginRoot: string,
): Promise<{ skills: SkillFiles[]; invalid: string[] }> {
  const root = await join(pluginRoot, "skills");
  const skills: SkillFiles[] = [];
  const invalid: string[] = [];
  const entries = await readDir(root);
  await Promise.all(
    entries.map(async ({ name }) => {
      const folder = await join(root, name);
      if (!(await stat(folder).catch(() => undefined))?.isDirectory) return;
      try {
        const files = await readDir(folder);
        if (!files.some((file) => file.name === "SKILL.md")) return;
        if (!(await stat(await join(folder, "SKILL.md"))).isFile) return;
        skills.push(await readPluginSkill(folder, name));
      } catch (error) {
        logger.warn(`Failed to read plugin skill ${name} in ${root}`, error);
        invalid.push(name);
      }
    }),
  );
  return {
    skills: skills.sort((a, b) => a.name.localeCompare(b.name)),
    invalid: invalid.sort(),
  };
}

async function loadPluginSkills(): Promise<Skill[]> {
  const plugins = getDefaultStore()
    .get(installedPluginsAtom)
    .filter((plugin) => plugin.enabled && plugin.skills.length > 0);
  const found = await Promise.all(
    plugins.map((plugin) =>
      findPluginSkills(plugin.root)
        .then(({ skills }) =>
          skills.map((skill) => ({
            ...skill,
            name: `${plugin.name}:${skill.name}`,
            title: skill.name,
            source: plugin.displayName,
          })),
        )
        .catch((error: unknown) => {
          logger.warn(`Failed to look for skills in plugin ${plugin.name}`, error);
          return [];
        }),
    ),
  );
  return found.flat();
}

export async function loadSkills(project: Project | undefined): Promise<Skill[]> {
  const pluginSkills = loadPluginSkills();
  const globalFolders = getDefaultStore().get(globalSkillsFoldersAtom);
  const folders = await Promise.all(
    getSkillsFolders(project).map((entry) =>
      findSkillsInFolder(entry, project?.folder)
        .then((skills) =>
          skills.map((skill) => ({
            ...skill,
            title: skill.name,
            source: globalFolders.includes(entry) ? "Global" : "Project",
          })),
        )
        .catch((error: unknown) => {
          logger.warn(`Failed to look for skills in ${entry}`, error);
          return [];
        }),
    ),
  );
  const skills = new Map<string, Skill>();
  for (const skill of await pluginSkills) skills.set(skill.name, skill);
  for (const skill of folders.flat()) skills.set(skill.name, skill);
  return [...skills.values()].sort((a, b) => collator.compare(a.title, b.title));
}
