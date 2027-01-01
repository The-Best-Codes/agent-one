import { IconMessageSearch } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";
import { Link } from "react-router";

import { Badge } from "@/components/ui/badge";
import { formatCount } from "@/lib/intl";

import { getLongTitleText, getToolInput } from "./tool-input";
import { ToolBlock, ToolList, ToolListItem, ToolUI } from "./tool-ui";

interface SearchChatsResult {
  chatId: string;
  title?: string;
  snippet?: string;
  isCurrent?: boolean;
}

const parseResults = (output: unknown): SearchChatsResult[] => {
  const results = (output as { results?: unknown } | undefined)?.results;
  return Array.isArray(results) ? (results as SearchChatsResult[]) : [];
};

export const MessagePartToolSearchChats = ({ part }: { part: ToolUIPart }) => {
  const query = getToolInput<{ query: string }>(part).query?.trim();
  const longQuery = getLongTitleText(part, query);
  const results = parseResults(part.output);
  const count = formatCount(results.length, { one: "chat", other: "chats" });

  return (
    <ToolUI
      part={part}
      icon={IconMessageSearch}
      ask={query ? `search your chats for "${query}"` : "look at your recent chats"}
      running={query ? `Searching your chats for "${query}"` : "Looking at your recent chats"}
      done={query ? `Found ${count} for "${query}"` : `Looked at ${count}`}
      details={longQuery && <ToolBlock>{longQuery}</ToolBlock>}
      result={
        results.length > 0 && (
          <ToolList>
            {results.map((result) => (
              <ToolListItem
                key={result.chatId}
                title={
                  <Link to={`/chat/${result.chatId}`} className="inline-link">
                    {result.title || "Untitled chat"}
                  </Link>
                }
                badge={result.isCurrent && <Badge variant="secondary">This chat</Badge>}
                description={result.snippet}
              />
            ))}
          </ToolList>
        )
      }
    />
  );
};

MessagePartToolSearchChats.displayName = "MessagePartToolSearchChats";
