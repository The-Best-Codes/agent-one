import {
  type Icon,
  IconAlertOctagon,
  IconAlertTriangle,
  IconBulb,
  IconInfoCircle,
  IconMessageReport,
} from "@tabler/icons-react";
import type { UIMessage } from "ai";
import { useAtomValue } from "jotai";
import Markdown, { type MarkdownToJSX, RuleType, sanitizer } from "markdown-to-jsx";
import { marked, type Token, type Tokens } from "marked";
import { Children, type ComponentProps, memo, useMemo, useRef } from "react";
import { Link } from "react-router";
import remend from "remend";

import { ChatLink } from "@/components/chat/chat-link";
import { MentionChip } from "@/components/chat/mention-chip";
import { Alert, AlertTitle } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { parseChatMentionHref, parseLocalPath } from "@/lib/chat-mentions";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { cn } from "@/lib/utils";

import { CodeBlock } from "./codeblock";
import { MarkdownImage } from "./markdown-image";

type MarkdownBlock = {
  type: string;
  content: string;
  lang?: string;
  complete?: boolean;
  linkLabel?: string;
};

type ParsedMarkdown = {
  remendEnabled: boolean;
  stableSource: string;
  stableBlocks: MarkdownBlock[];
  blocks: MarkdownBlock[];
};

const UNSTABLE_TAIL_TOKEN_COUNT = 2;
const CLOSING_FENCE = /\n {0,3}(`{3,}|~{3,})[ \t]*$/;

function tokenToBlock(token: Token): MarkdownBlock {
  if (token.type === "code") {
    return {
      type: "code",
      content: (token as Tokens.Code).text,
      lang: (token as Tokens.Code).lang,
      complete: CLOSING_FENCE.test(token.raw.trimEnd()),
    };
  }

  return {
    type: token.type,
    content: token.raw,
    linkLabel: token.type === "def" ? (token as Tokens.Def).tag : undefined,
  };
}

function getUsedLinkDefinitions(block: MarkdownBlock, linkDefinitions: MarkdownBlock[]) {
  if (linkDefinitions.length === 0 || block.type === "code" || block.type === "def") return "";

  const text = block.content.toLowerCase().replace(/\s+/g, " ");
  return linkDefinitions
    .filter((definition) => text.includes(`[${definition.linkLabel}]`))
    .map((definition) => definition.content.trim())
    .join("\n");
}

function parseMarkdownIntoBlocks(
  markdown: string,
  remendEnabled: boolean,
  previous: ParsedMarkdown | null,
): ParsedMarkdown {
  const canReuse =
    previous !== null &&
    previous.remendEnabled === remendEnabled &&
    markdown.startsWith(previous.stableSource);
  const stableSource = canReuse ? previous.stableSource : "";
  const stableBlocks = canReuse ? previous.stableBlocks : [];

  const tail = markdown.slice(stableSource.length);
  const tokens = marked.lexer(remendEnabled ? remend(tail) : tail);
  const tailBlocks = tokens.map(tokenToBlock);

  let settledLength = 0;
  let settledCount = 0;
  while (settledCount < tokens.length - UNSTABLE_TAIL_TOKEN_COUNT) {
    const raw = tokens[settledCount].raw;
    if (!tail.startsWith(raw, settledLength)) {
      break;
    }
    settledLength += raw.length;
    settledCount++;
  }

  return {
    remendEnabled,
    stableSource:
      settledCount > 0 ? markdown.slice(0, stableSource.length + settledLength) : stableSource,
    stableBlocks:
      settledCount > 0 ? [...stableBlocks, ...tailBlocks.slice(0, settledCount)] : stableBlocks,
    blocks: [...stableBlocks, ...tailBlocks],
  };
}

const ALERTS: Record<string, { title: string; icon: Icon; variant?: "destructive" }> = {
  NOTE: { title: "Note", icon: IconInfoCircle },
  TIP: { title: "Tip", icon: IconBulb },
  IMPORTANT: { title: "Important", icon: IconMessageReport },
  WARNING: { title: "Warning", icon: IconAlertTriangle },
  CAUTION: { title: "Caution", icon: IconAlertOctagon, variant: "destructive" },
};

function isImage(node: MarkdownToJSX.ASTNode): boolean {
  return (
    node.type === RuleType.image || (node.type === RuleType.link && node.children.some(isImage))
  );
}

function isBlank(node: MarkdownToJSX.ASTNode) {
  return node.type === RuleType.breakLine || (node.type === RuleType.text && !node.text.trim());
}

const AUTO_DIRECTION = { props: { dir: "auto" } };

function createMarkdownOptions(
  allowInternalLinks: boolean,
  idPrefix: string,
): MarkdownToJSX.Options {
  return {
    disableParsingRawHTML: true,
    forceBlock: true,
    wrapper: null,
    sanitizer(value, tag, attribute) {
      return parseLocalPath(value) ? value : sanitizer(value, tag, attribute);
    },
    slugify(input, defaultSlugify) {
      const slug = defaultSlugify(input);
      return slug && `${idPrefix}-${slug}`;
    },
    renderRule(next, node, renderChildren, state) {
      if (node.type === RuleType.text && node.text.includes("\n")) {
        return node.text
          .split("\n")
          .flatMap((part, index) =>
            index ? [<br key={`${state.key}-${index}`} />, part] : [part],
          );
      }
      if (node.type === RuleType.blockQuote && node.alert) {
        const alert = ALERTS[node.alert] ?? {
          title: node.alert.charAt(0) + node.alert.slice(1).toLowerCase(),
          icon: IconInfoCircle,
        };
        return (
          <Alert key={state.key} variant={alert.variant} className="my-4 first:mt-0 last:mb-0">
            <alert.icon />
            <AlertTitle>{alert.title}</AlertTitle>
            <div className="*:first:mt-0 *:last:mb-0">{renderChildren(node.children, state)}</div>
          </Alert>
        );
      }
      if (node.type === RuleType.image) {
        return (
          <MarkdownImage key={state.key} src={node.target} alt={node.alt} title={node.title} />
        );
      }
      if (node.type === RuleType.paragraph && node.children.some(isImage)) {
        const isGallery = node.children.every((child) => isImage(child) || isBlank(child));
        return (
          <div
            key={state.key}
            dir="auto"
            className={cn(
              "my-4 first:mt-0 last:mb-0",
              isGallery && "flex flex-wrap items-start gap-2",
            )}
          >
            {renderChildren(isGallery ? node.children.filter(isImage) : node.children, state)}
          </div>
        );
      }
      return next();
    },
    overrides: {
      p: AUTO_DIRECTION,
      li: AUTO_DIRECTION,
      ol(props: ComponentProps<"ol">) {
        const lastNumber = (props.start ?? 1) + Children.count(props.children) - 1;
        const digits = String(lastNumber).length;
        return (
          <ol
            {...props}
            style={digits > 2 ? { paddingInlineStart: `${digits + 1}ch` } : undefined}
          />
        );
      },
      h1: AUTO_DIRECTION,
      h2: AUTO_DIRECTION,
      h3: AUTO_DIRECTION,
      h4: AUTO_DIRECTION,
      h5: AUTO_DIRECTION,
      h6: AUTO_DIRECTION,
      a(props: ComponentProps<"a">) {
        if (allowInternalLinks && props.href?.startsWith("/")) {
          return <Link to={props.href} {...props} className="inline-link" />;
        }

        const mention = parseChatMentionHref(
          props.href,
          [props.children]
            .flat()
            .filter((child) => typeof child === "string")
            .join(""),
        );
        if (mention) {
          return <MentionChip mention={mention} />;
        }

        if (props.href?.startsWith("#")) {
          const target = props.href.slice(1);
          return (
            <a
              {...props}
              href={target ? `#${idPrefix}-${target}` : props.href}
              className="inline-link"
            />
          );
        }

        return <ChatLink {...props} className="inline-link" />;
      },
      table(props: ComponentProps<"table">) {
        return (
          <Table
            {...props}
            containerClassName="my-4 rounded-md border border-border first:mt-0 last:mb-0 group-data-tinted/message:bg-background group-data-tinted/message:text-foreground"
            className="not-prose"
          />
        );
      },
      thead(props: ComponentProps<"thead">) {
        return <TableHeader {...props} />;
      },
      tbody(props: ComponentProps<"tbody">) {
        return <TableBody {...props} />;
      },
      tr(props: ComponentProps<"tr">) {
        return <TableRow {...props} />;
      },
      th(props: ComponentProps<"th">) {
        return <TableHead {...props} />;
      },
      td(props: ComponentProps<"td">) {
        return <TableCell {...props} />;
      },
      input(props: ComponentProps<"input">) {
        return <input {...props} disabled />;
      },
    },
  };
}

const MemoizedMarkdownBlock = memo(
  ({
    block,
    complete,
    linkDefinitions,
    markdownOptions,
    messageRole,
    remendEnabled,
    simpleCodeBlocks,
  }: {
    block: MarkdownBlock;
    complete?: boolean;
    linkDefinitions: string;
    markdownOptions: MarkdownToJSX.Options;
    messageRole: UIMessage["role"];
    remendEnabled: boolean;
    simpleCodeBlocks?: boolean;
  }) => {
    const { type, content, lang } = block;

    if (type === "code") {
      if (simpleCodeBlocks) {
        return (
          <pre>
            <code>{content}</code>
          </pre>
        );
      }

      return (
        <CodeBlock content={content} lang={lang} complete={complete} messageRole={messageRole} />
      );
    } else {
      const completedContent = remendEnabled ? remend(content) : content;
      return (
        <Markdown options={markdownOptions}>
          {linkDefinitions ? `${completedContent}\n\n${linkDefinitions}` : completedContent}
        </Markdown>
      );
    }
  },
  (prevProps, nextProps) => {
    return (
      prevProps.block.type === nextProps.block.type &&
      prevProps.block.content === nextProps.block.content &&
      prevProps.block.lang === nextProps.block.lang &&
      prevProps.complete === nextProps.complete &&
      prevProps.linkDefinitions === nextProps.linkDefinitions &&
      prevProps.markdownOptions === nextProps.markdownOptions &&
      prevProps.remendEnabled === nextProps.remendEnabled &&
      prevProps.simpleCodeBlocks === nextProps.simpleCodeBlocks
    );
  },
);

MemoizedMarkdownBlock.displayName = "MemoizedMarkdownBlock";

export const MemoizedMarkdown = memo(
  ({
    allowInternalLinks,
    content,
    id,
    messageRole,
    simpleCodeBlocks,
    streaming = false,
  }: {
    allowInternalLinks?: boolean;
    content: string;
    id: string;
    messageRole: UIMessage["role"];
    simpleCodeBlocks?: boolean;
    streaming?: boolean;
  }) => {
    const remendEnabled = useAtomValue(settingAtoms.REMEND_ENABLED);
    const parsedRef = useRef<ParsedMarkdown | null>(null);
    const blocks = useMemo(() => {
      const parsed = parseMarkdownIntoBlocks(content, remendEnabled, parsedRef.current);
      parsedRef.current = parsed;
      return parsed.blocks;
    }, [content, remendEnabled]);
    const markdownOptions = useMemo(
      () => createMarkdownOptions(allowInternalLinks ?? false, id),
      [allowInternalLinks, id],
    );

    const linkDefinitions = blocks.filter(
      (block, index) =>
        block.linkLabel &&
        !block.linkLabel.startsWith("^") &&
        (!streaming || index < blocks.length - 1),
    );

    return blocks.map((block, index) => (
      <MemoizedMarkdownBlock
        block={block}
        complete={block.type === "code" ? block.complete || !streaming : undefined}
        linkDefinitions={getUsedLinkDefinitions(block, linkDefinitions)}
        markdownOptions={markdownOptions}
        messageRole={messageRole}
        remendEnabled={remendEnabled}
        simpleCodeBlocks={simpleCodeBlocks}
        key={`${id}-block_${index}`}
      />
    ));
  },
);

MemoizedMarkdown.displayName = "MemoizedMarkdown";
