import { IconInfoCircle } from "@tabler/icons-react";
import { Fragment, type ReactNode } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

export interface PluginContentsItem {
  id: string;
  name: string;
  description: ReactNode;
  action?: ReactNode;
}

export function PluginContentsList({
  title,
  items,
  showFullDescriptions = false,
}: {
  title: string;
  items: PluginContentsItem[];
  showFullDescriptions?: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{title}</h3>
      <div className="rounded-lg border">
        {items.map((item, index) => (
          <Fragment key={item.id}>
            {index > 0 ? <Separator /> : null}
            <Item size="xs">
              <ItemContent className="min-w-0">
                <ItemTitle className="wrap-anywhere">{item.name}</ItemTitle>
                <ItemDescription
                  className={cn("wrap-anywhere", showFullDescriptions && "line-clamp-none")}
                >
                  {item.description}
                </ItemDescription>
              </ItemContent>
              {item.action ? <ItemActions>{item.action}</ItemActions> : null}
            </Item>
          </Fragment>
        ))}
      </div>
    </section>
  );
}

export function PluginIssues({ issues }: { issues: string[] }) {
  if (issues.length === 0) return null;
  return (
    <Alert>
      <IconInfoCircle />
      <AlertTitle>Some parts of this plugin won't be used</AlertTitle>
      <AlertDescription className="min-w-0">
        <ul className="flex list-disc flex-col gap-1 pl-4 wrap-anywhere">
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
