import { IconArrowRight } from "@tabler/icons-react";

export function ExtensionCredits({
  author,
  version,
  previousVersion,
}: {
  author?: string;
  version?: string;
  previousVersion?: string;
}) {
  if (!author && !version) return null;

  return (
    <p className="text-muted-foreground text-xs wrap-anywhere">
      {author ? `By ${author}` : null}
      {author && version ? " · " : null}
      {version && previousVersion && previousVersion !== version ? (
        <span className="inline-flex flex-wrap items-center gap-1">
          {`Version ${previousVersion}`}
          <IconArrowRight className="size-3" aria-label="to" />
          {version}
        </span>
      ) : version ? (
        `Version ${version}`
      ) : null}
    </p>
  );
}
