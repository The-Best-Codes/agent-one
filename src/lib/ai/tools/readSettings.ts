import { tool } from "ai";
import { getDefaultStore } from "jotai";
import { z } from "zod";

import { type SettingAtom, settingAtoms } from "@/lib/jotai/settings-atoms";
import { SETTING_KEYS, SETTINGS, type SettingKey } from "@/lib/settings/definitions";

export const createReadSettingsTool = () =>
  tool({
    description:
      "Read the desktop app's settings that you can access. Without key, lists every setting's key, label, and whether you can only read it or also update it. With key, returns that setting's current value, default, and possible options.",
    inputSchema: z.object({
      key: z.string().min(1).optional().describe("A setting key from the list."),
    }),
    execute: async ({ key }) => {
      if (key === undefined) {
        return {
          keys: SETTING_KEYS.filter((settingKey) => SETTINGS[settingKey].ai).map((settingKey) => ({
            key: settingKey,
            label: SETTINGS[settingKey].label,
            access: SETTINGS[settingKey].ai,
          })),
        };
      }

      const definition = SETTINGS[key as SettingKey];
      if (!definition?.ai) {
        throw new Error(
          `Setting key "${key}" is not available to AgentOne. Leave out key to list them.`,
        );
      }

      return {
        key,
        ...definition,
        value: getDefaultStore().get(settingAtoms[key as SettingKey] as SettingAtom<unknown>),
      };
    },
  });
