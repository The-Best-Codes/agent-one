import { formatNumber } from "@/lib/intl";
import { SETTINGS, type SettingKey } from "@/lib/settings/definitions";

const getDefinition = (key: string | undefined) =>
  key && Object.hasOwn(SETTINGS, key) ? SETTINGS[key as SettingKey] : undefined;

export function describeSetting(key: string | undefined) {
  return key ? `the "${getDefinition(key)?.label ?? key}" setting` : "a setting";
}

export function formatSettingValue(key: string | undefined, value: unknown) {
  const definition = getDefinition(key);
  if (definition && "options" in definition && typeof value === "string") {
    const options: Record<string, string> = definition.options;
    if (Object.hasOwn(options, value)) return options[value];
  }
  if (typeof value === "boolean") return value ? "on" : "off";
  if (typeof value === "number") return formatNumber(value);
  return JSON.stringify(value);
}
