import { IconSettings } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";
import { useAtomValue } from "jotai";

import { truncateText } from "@/lib/intl";
import { type SettingAtom, settingAtoms } from "@/lib/jotai/settings-atoms";
import { SETTINGS, type SettingKey } from "@/lib/settings/definitions";

import { getToolInput } from "./tool-input";
import { describeSetting, formatSettingValue } from "./tool-setting";
import { ToolBlock, ToolUI } from "./tool-ui";

const MAX_INLINE_VALUE_LENGTH = 60;

const CurrentValue = ({ settingKey }: { settingKey: SettingKey }) => {
  const value = useAtomValue(settingAtoms[settingKey] as SettingAtom<unknown>);
  return truncateText(formatSettingValue(settingKey, value) ?? "nothing", MAX_INLINE_VALUE_LENGTH);
};

const isReadableSetting = (key: string): key is SettingKey =>
  Object.hasOwn(SETTINGS, key) && Boolean(SETTINGS[key as SettingKey].ai);

export const MessagePartToolUpdateSetting = ({ part }: { part: ToolUIPart }) => {
  const input = getToolInput<{ key: string; value: unknown }>(part);
  const output = part.output as { value?: unknown } | undefined;

  const target = describeSetting(input.key);
  const value = formatSettingValue(input.key, output?.value ?? input.value);
  const isLongValue = value !== undefined && value.length > MAX_INLINE_VALUE_LENGTH;
  const newValue = value === undefined ? "" : ` to ${truncateText(value, MAX_INLINE_VALUE_LENGTH)}`;

  return (
    <ToolUI
      part={part}
      icon={IconSettings}
      ask={
        part.state === "approval-requested" && input.key && isReadableSetting(input.key) ? (
          <>
            change {target} from <CurrentValue settingKey={input.key} />
            {newValue}
          </>
        ) : (
          `change ${target}${newValue}`
        )
      }
      running={`Changing ${target}${newValue}`}
      done={`Changed ${target}${newValue}`}
      details={isLongValue && <ToolBlock isCode>{value}</ToolBlock>}
    />
  );
};

MessagePartToolUpdateSetting.displayName = "MessagePartToolUpdateSetting";
