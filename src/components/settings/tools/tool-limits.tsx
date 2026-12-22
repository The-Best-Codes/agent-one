import { IconRestore } from "@tabler/icons-react";
import { useAtom } from "jotai";
import { Fragment, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { DEFAULT_SETTINGS } from "@/lib/settings/definitions";
import { getMergedToolConfigs } from "@/lib/settings/tools";
import type { ToolConfigs, ToolId } from "@/lib/settings/types";

const defaults = DEFAULT_SETTINGS.TOOL_CONFIGS;

interface LimitField {
  id: string;
  label: string;
  description: string;
  value: number;
  min: number;
  max: number;
  defaultValue: number;
  onChange: (value: number) => void;
}

function LimitRow({ id, label, description, value, min, max, defaultValue, onChange }: LimitField) {
  const [draft, setDraft] = useState<string | null>(null);
  const resetValue = Math.max(min, Math.min(defaultValue, max));

  const commitDraft = () => {
    if (draft === null) {
      return;
    }

    const parsed = Number.parseInt(draft, 10);
    const nextValue = Math.max(min, Math.min(Number.isNaN(parsed) ? defaultValue : parsed, max));
    setDraft(null);

    if (nextValue !== value) {
      onChange(nextValue);
    }
  };

  return (
    <Item size="xs">
      <ItemContent>
        <ItemTitle>
          <label htmlFor={id}>{label}</label>
        </ItemTitle>
        <ItemDescription className="line-clamp-3">{description}</ItemDescription>
      </ItemContent>
      <ItemActions className="gap-1">
        <Input
          id={id}
          type="number"
          min={min}
          max={max}
          value={draft ?? String(value)}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commitDraft}
          className="w-24"
        />
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => {
            setDraft(null);
            if (resetValue !== value) {
              onChange(resetValue);
            }
          }}
          disabled={value === resetValue && draft === null}
          aria-label={`Reset ${label} to default`}
        >
          <IconRestore />
        </Button>
      </ItemActions>
    </Item>
  );
}

type ConfigChange = <T extends ToolId>(toolId: T, updates: Partial<ToolConfigs[T]>) => void;

function getLimitGroups(
  configs: ToolConfigs,
  onConfigChange: ConfigChange,
): { title: string; fields: LimitField[] }[] {
  return [
    {
      title: "Web search",
      fields: [
        {
          id: "search-concurrent",
          label: "Searches at once",
          description: "Searches that may run at the same time.",
          value: configs.webSearch.maxConcurrent,
          min: 1,
          max: 50,
          defaultValue: defaults.webSearch.maxConcurrent,
          onChange: (maxConcurrent) => onConfigChange("webSearch", { maxConcurrent }),
        },
        {
          id: "search-results",
          label: "Results per search",
          description: "Results returned for each search.",
          value: configs.webSearch.defaultMaxResults,
          min: 1,
          max: 200,
          defaultValue: defaults.webSearch.defaultMaxResults,
          onChange: (defaultMaxResults) => onConfigChange("webSearch", { defaultMaxResults }),
        },
        {
          id: "search-pages",
          label: "Result pages per search",
          description: "Pages of results fetched for each search.",
          value: configs.webSearch.defaultMaxPages,
          min: 1,
          max: 20,
          defaultValue: defaults.webSearch.defaultMaxPages,
          onChange: (defaultMaxPages) => onConfigChange("webSearch", { defaultMaxPages }),
        },
      ],
    },
    {
      title: "Reading web pages",
      fields: [
        {
          id: "url-min",
          label: "Fewest pages at once",
          description: "The fewest pages AgentOne asks for in one go.",
          value: configs.getUrlContent.minUrls,
          min: 1,
          max: configs.getUrlContent.maxUrls,
          defaultValue: defaults.getUrlContent.minUrls,
          onChange: (minUrls) => onConfigChange("getUrlContent", { minUrls }),
        },
        {
          id: "url-max",
          label: "Most pages at once",
          description: "The most pages AgentOne can ask for in one go.",
          value: configs.getUrlContent.maxUrls,
          min: configs.getUrlContent.minUrls,
          max: 200,
          defaultValue: defaults.getUrlContent.maxUrls,
          onChange: (maxUrls) => onConfigChange("getUrlContent", { maxUrls }),
        },
        {
          id: "url-maxlength",
          label: "Characters per page",
          description: "Read from each page, unless AgentOne asks for a different length.",
          value: configs.getUrlContent.defaultMaxLength,
          min: 100,
          max: 50000,
          defaultValue: defaults.getUrlContent.defaultMaxLength,
          onChange: (defaultMaxLength) => onConfigChange("getUrlContent", { defaultMaxLength }),
        },
      ],
    },
    {
      title: "Reading files",
      fields: [
        {
          id: "viewFile-maxchars",
          label: "Characters per file",
          description: "Read from a file at once, unless AgentOne asks for a different length.",
          value: configs.viewFile.defaultMaxChars,
          min: 100,
          max: 100000,
          defaultValue: defaults.viewFile.defaultMaxChars,
          onChange: (defaultMaxChars) => onConfigChange("viewFile", { defaultMaxChars }),
        },
      ],
    },
    {
      title: "Running commands",
      fields: [
        {
          id: "executeCommand-timeout",
          label: "Time limit (seconds)",
          description: "How long a command may run before it's stopped.",
          value: Math.round(configs.executeCommand.defaultTimeoutMs / 1000),
          min: 1,
          max: 600,
          defaultValue: defaults.executeCommand.defaultTimeoutMs / 1000,
          onChange: (seconds) =>
            onConfigChange("executeCommand", { defaultTimeoutMs: seconds * 1000 }),
        },
        {
          id: "executeCommand-scrollback",
          label: "Output kept (characters)",
          description: "How much of a command's output AgentOne can see.",
          value: configs.executeCommand.maxScrollbackChars,
          min: 1000,
          max: 500000,
          defaultValue: defaults.executeCommand.maxScrollbackChars,
          onChange: (maxScrollbackChars) =>
            onConfigChange("executeCommand", { maxScrollbackChars }),
        },
      ],
    },
    {
      title: "Reading past chats",
      fields: [
        {
          id: "searchChats-maxresults",
          label: "Chats per search",
          description: "Chats returned for each search.",
          value: configs.searchChats.defaultMaxResults,
          min: 1,
          max: 50,
          defaultValue: defaults.searchChats.defaultMaxResults,
          onChange: (defaultMaxResults) => onConfigChange("searchChats", { defaultMaxResults }),
        },
        {
          id: "readChat-defaultmaxchars",
          label: "Characters per read",
          description: "Read from a chat at once, unless AgentOne asks for more or less.",
          value: configs.readChat.defaultMaxChars,
          min: 1000,
          max: configs.readChat.maxChars,
          defaultValue: defaults.readChat.defaultMaxChars,
          onChange: (defaultMaxChars) => onConfigChange("readChat", { defaultMaxChars }),
        },
        {
          id: "readChat-maxchars",
          label: "Most characters per read",
          description: "The most AgentOne can read from a chat at once.",
          value: configs.readChat.maxChars,
          min: 5000,
          max: 100000,
          defaultValue: defaults.readChat.maxChars,
          onChange: (maxChars) =>
            onConfigChange("readChat", {
              maxChars,
              defaultMaxChars: Math.min(configs.readChat.defaultMaxChars, maxChars),
            }),
        },
      ],
    },
  ];
}

export function ToolLimits() {
  const [toolConfigs, setToolConfigs] = useAtom(settingAtoms.TOOL_CONFIGS);
  const configs = getMergedToolConfigs(toolConfigs);

  const onConfigChange: ConfigChange = (id, updates) => {
    setToolConfigs((prev) => ({
      ...prev,
      [id]: { ...defaults[id], ...prev[id], ...updates },
    }));
  };

  return getLimitGroups(configs, onConfigChange).map((group) => (
    <section key={group.title} className="flex flex-col gap-2">
      <h3 className="text-muted-foreground text-xs font-medium">{group.title}</h3>
      <div className="rounded-lg border">
        {group.fields.map((field, index) => (
          <Fragment key={field.id}>
            {index > 0 ? <Separator /> : null}
            <LimitRow {...field} />
          </Fragment>
        ))}
      </div>
    </section>
  ));
}
