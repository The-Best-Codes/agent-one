import {
  IconFolder,
  IconPaperclip,
  IconPuzzle,
  IconPlus,
  IconSettings,
  IconSlash,
} from "@tabler/icons-react";
import { useAtomValue } from "jotai";
import { useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router";

import { SearchInput } from "@/components/common/search-input";
import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { useModel, useUpdateModelConfig } from "@/contexts/model/model-hooks";
import {
  DEFAULT_TOOL_SEARCH_MODE,
  getDisabledExtensions,
  getToolBehavior,
  getToolSearchMode,
  TOOL_SEARCH_MODES,
  type ToolSearchMode,
} from "@/hooks/ai/use-model-catalog";
import { getInstalledExtensionMetadata } from "@/lib/extensions/metadata";
import { includesText } from "@/lib/intl";
import { activeMcpServersAtom } from "@/lib/jotai/plugin-atoms";
import { ExtensionIcon } from "@/routes/extensions/components/extension-icon";

const TOOL_SEARCH_LABELS: Record<ToolSearchMode, string> = {
  recommended: "Recommended",
  off: "Off",
  extensions: "Extensions only",
  all: "All tools",
};

const ExtensionsSubmenuContent = () => {
  const { currentModelConfig } = useModel();
  const updateModelConfig = useUpdateModelConfig();
  const servers = useAtomValue(activeMcpServersAtom);
  const { id: chatId } = useParams<{ id: string }>();
  const [query, setQuery] = useState("");
  const toolSearch = getToolSearchMode(currentModelConfig);
  const disabledExtensions = getDisabledExtensions(currentModelConfig);
  const scope = chatId ? "in this chat" : "in new chats";

  const extensions = useMemo(
    () =>
      servers
        .filter((server) => server.enabled)
        .map((server) => {
          const metadata = getInstalledExtensionMetadata(server);
          return {
            id: server.id,
            name: server.name || metadata?.displayName || "Custom extension",
            iconUrl: metadata?.iconUrl,
          };
        }),
    [servers],
  );
  const search = query.trim();
  const visibleExtensions = search
    ? extensions.filter((extension) => includesText(extension.name, search))
    : extensions;

  const toggleExtension = (id: string, enabled: boolean) => {
    const next = enabled
      ? disabledExtensions.filter((item) => item !== id)
      : [...disabledExtensions, id];
    updateModelConfig({ disabledExtensions: next.length > 0 ? next : undefined });
  };

  return (
    <DropdownMenuSubContent className="w-64">
      {extensions.length > 0 && (
        <SearchInput
          autoFocus
          containerClassName="mb-1"
          placeholder="Search extensions"
          aria-label="Search extensions"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (!["ArrowDown", "ArrowUp", "Escape"].includes(event.key)) {
              event.stopPropagation();
            }
          }}
        />
      )}
      <DropdownMenuGroup>
        <DropdownMenuLabel>On {scope}</DropdownMenuLabel>
        {visibleExtensions.length === 0 ? (
          <DropdownMenuItem disabled>
            {extensions.length === 0 ? "No extensions are turned on" : "No matching extensions"}
          </DropdownMenuItem>
        ) : (
          <ScrollArea viewportClassName="max-h-64 [&>div]:block!">
            {visibleExtensions.map((extension) => {
              const enabled = !disabledExtensions.includes(extension.id);
              return (
                <DropdownMenuItem
                  key={extension.id}
                  onSelect={(event) => {
                    event.preventDefault();
                    toggleExtension(extension.id, !enabled);
                  }}
                >
                  <ExtensionIcon name={extension.name} src={extension.iconUrl} size="sm" />
                  <span className="min-w-0 flex-1 truncate">{extension.name}</span>
                  <Switch
                    size="sm"
                    checked={enabled}
                    tabIndex={-1}
                    aria-label={`Use ${extension.name} ${scope}`}
                    className="pointer-events-none"
                  />
                </DropdownMenuItem>
              );
            })}
          </ScrollArea>
        )}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Load tools on demand</DropdownMenuSubTrigger>
          <DropdownMenuPortal>
            <DropdownMenuSubContent>
              <DropdownMenuGroup>
                <DropdownMenuRadioGroup
                  value={toolSearch}
                  onValueChange={(value) => {
                    const mode = TOOL_SEARCH_MODES.find((item) => item === value);
                    if (!mode) return;
                    updateModelConfig({
                      toolSearch: mode === DEFAULT_TOOL_SEARCH_MODE ? undefined : mode,
                    });
                  }}
                >
                  {TOOL_SEARCH_MODES.map((mode) => (
                    <DropdownMenuRadioItem
                      key={mode}
                      value={mode}
                      onSelect={(event) => event.preventDefault()}
                    >
                      {TOOL_SEARCH_LABELS[mode]}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuSubContent>
          </DropdownMenuPortal>
        </DropdownMenuSub>
        <DropdownMenuItem asChild>
          <Link to="/extensions">
            <IconSettings />
            Manage extensions
          </Link>
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </DropdownMenuSubContent>
  );
};

export const ComposerAddMenu = ({
  disabled,
  attachDisabled,
  extensionsDisabled,
  onAddFiles,
  onAddFolder,
  onSlashCommand,
}: {
  disabled: boolean;
  attachDisabled: boolean;
  extensionsDisabled: boolean;
  onAddFiles: () => void;
  onAddFolder?: () => void;
  onSlashCommand?: () => void;
}) => {
  const { currentModelConfig } = useModel();
  const toolsDisabled = getToolBehavior(currentModelConfig) === "disable";
  const pendingSlashRef = useRef(false);

  return (
    <DropdownMenu modal={false}>
      <AdaptiveTooltip>
        <AdaptiveTooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              data-testid="attach-button"
              data-tour="attach"
              type="button"
              size="icon"
              variant="outline"
              disabled={disabled}
              aria-label="Add files, extensions, and more"
            >
              <IconPlus />
            </Button>
          </DropdownMenuTrigger>
        </AdaptiveTooltipTrigger>
        <AdaptiveTooltipContent>Add files, extensions, and more</AdaptiveTooltipContent>
      </AdaptiveTooltip>
      <DropdownMenuContent
        align="start"
        side="top"
        className="w-60"
        onCloseAutoFocus={(event) => {
          if (!pendingSlashRef.current) return;
          pendingSlashRef.current = false;
          event.preventDefault();
          onSlashCommand?.();
        }}
      >
        <DropdownMenuGroup>
          <DropdownMenuItem disabled={attachDisabled} onSelect={onAddFiles}>
            <IconPaperclip />
            Add files or photos
          </DropdownMenuItem>
          {onAddFolder && (
            <DropdownMenuItem disabled={attachDisabled} onSelect={onAddFolder}>
              <IconFolder />
              Add folder
            </DropdownMenuItem>
          )}
          {onSlashCommand && (
            <DropdownMenuItem
              onSelect={() => {
                pendingSlashRef.current = true;
              }}
            >
              <IconSlash />
              Slash commands
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger disabled={toolsDisabled || extensionsDisabled}>
              <IconPuzzle />
              Extensions
            </DropdownMenuSubTrigger>
            <DropdownMenuPortal>
              <ExtensionsSubmenuContent />
            </DropdownMenuPortal>
          </DropdownMenuSub>
        </DropdownMenuGroup>
        {toolsDisabled && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>
              Turn on tools to add files or extensions, so AgentOne can open them.
            </DropdownMenuLabel>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
