import { IconSearch } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { ChatLink } from "@/components/chat/chat-link";
import { formatCount } from "@/lib/intl";

import { getLongTitleText, getToolInput } from "./tool-input";
import { ToolBlock, ToolList, ToolListItem, ToolMeta, ToolUI } from "./tool-ui";

interface WebSearchOutput {
  query?: string;
  total_results?: number;
  results?: { title: string; url: string; snippet: string; display_url: string }[];
  search_url?: string;
}

export const MessagePartToolWebSearch = ({ part }: { part: ToolUIPart }) => {
  const output = part.output as WebSearchOutput | undefined;
  const query = output?.query ?? getToolInput<{ query: string }>(part).query;
  const target = query ? ` for "${query}"` : "";
  const longQuery = getLongTitleText(part, query);
  const results = output?.results ?? [];
  const count = formatCount(output?.total_results ?? results.length, {
    one: "result",
    other: "results",
  });

  return (
    <ToolUI
      part={part}
      icon={IconSearch}
      ask={`search the web${target}`}
      running={`Searching the web${target}`}
      done={`Found ${count}${target}`}
      details={longQuery && <ToolBlock>{longQuery}</ToolBlock>}
      result={
        (results.length > 0 || output?.search_url) && (
          <>
            {results.length > 0 && (
              <ToolList>
                {results.map((result, index) => (
                  <ToolListItem
                    key={index}
                    title={
                      <ChatLink href={result.url} className="inline-link">
                        {result.title}
                      </ChatLink>
                    }
                    description={
                      <>
                        <div className="truncate">{result.display_url}</div>
                        {result.snippet && (
                          <div className="text-foreground/80 line-clamp-2">{result.snippet}</div>
                        )}
                      </>
                    }
                  />
                ))}
              </ToolList>
            )}
            <ToolMeta
              items={[
                output?.search_url && (
                  <ChatLink href={output.search_url} className="inline-link">
                    See all results on DuckDuckGo
                  </ChatLink>
                ),
              ]}
            />
          </>
        )
      }
    />
  );
};

MessagePartToolWebSearch.displayName = "MessagePartToolWebSearch";
