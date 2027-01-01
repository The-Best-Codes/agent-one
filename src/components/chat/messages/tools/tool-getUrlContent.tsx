import { IconWorld } from "@tabler/icons-react";
import type { ToolUIPart } from "ai";

import { ChatLink } from "@/components/chat/chat-link";
import { Spinner } from "@/components/ui/spinner";
import { formatCount } from "@/lib/intl";

import { getToolInput } from "./tool-input";
import { ToolList, ToolListItem, ToolUI } from "./tool-ui";

interface UrlResult {
  url: string;
  title?: string;
  format?: string;
  length?: number;
  truncated?: boolean;
  error?: string;
  pending?: boolean;
}

const formatUrl = (url: string) => {
  try {
    const { hostname, pathname, search } = new URL(url);
    return `${hostname}${pathname === "/" ? "" : pathname}${search}`;
  } catch {
    return url;
  }
};

const describeTarget = (urls: string[]) => {
  if (urls.length === 0) return "a website";
  return urls.length === 1 ? formatUrl(urls[0]) : `${urls.length} websites`;
};

const describeResult = ({ url, title, format, length, truncated, error }: UrlResult) => {
  if (error) return <span className="text-destructive">{error}</span>;
  const count =
    length === undefined
      ? undefined
      : formatCount(length, { one: "character", other: "characters" });
  return [
    title && formatUrl(url),
    count && (truncated ? `Only the first ${count} were read` : count),
    (format === "raw" || format === "text") && "Raw content",
  ]
    .filter(Boolean)
    .join(" · ");
};

const UrlList = ({ results }: { results: UrlResult[] }) => (
  <ToolList>
    {results.map((result, index) => (
      <ToolListItem
        key={index}
        title={
          <ChatLink href={result.url} className="inline-link" title={result.url}>
            {result.title || formatUrl(result.url)}
          </ChatLink>
        }
        badge={result.pending && <Spinner />}
        description={!result.pending && describeResult(result)}
      />
    ))}
  </ToolList>
);

export const MessagePartToolGetUrlContent = ({ part }: { part: ToolUIPart }) => {
  const { urls = [] } = getToolInput<{ urls: string[] }>(part);
  const results =
    part.state === "output-available"
      ? (part.output as { results?: UrlResult[] } | undefined)?.results
      : undefined;
  const isRunning =
    part.state === "output-available" &&
    part.preliminary === true &&
    Boolean(results?.some((result) => result.pending));
  const failCount = results?.filter((result) => result.error).length ?? 0;
  const singleError = results?.length === 1 ? results[0].error : undefined;
  const target = describeTarget(results?.map((result) => result.url) ?? urls);

  return (
    <ToolUI
      part={part}
      icon={IconWorld}
      ask={`browse ${urls.length > 1 ? target : "a website"}`}
      running={`Browsing ${target}`}
      done={`Browsed ${target}${failCount > 0 ? ` (${failCount} failed)` : ""}`}
      failed={`Couldn't browse ${target}`}
      isRunning={isRunning}
      error={singleError}
      details={
        (!results || singleError) &&
        urls.length > 0 && <UrlList results={urls.map((url) => ({ url }))} />
      }
      result={results && results.length > 0 && <UrlList results={results} />}
    />
  );
};

MessagePartToolGetUrlContent.displayName = "MessagePartToolGetUrlContent";
