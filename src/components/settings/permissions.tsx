import {
  IconAccessible,
  IconCircleCheck,
  IconExternalLink,
  IconScreenShare,
  type TablerIcon,
} from "@tabler/icons-react";
import { Fragment } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { useComputerUsePermissions } from "@/hooks/use-computer-use-permissions";
import { type ComputerUsePermission, requestComputerUsePermission } from "@/lib/computer-use";
import { getLogger } from "@/lib/logger";
import { openNotificationSettings } from "@/lib/notifications";

const logger = getLogger(import.meta.url);

const PERMISSION_INFO: Record<
  ComputerUsePermission,
  { name: string; description: string; icon: TablerIcon }
> = {
  accessibility: {
    name: "Accessibility",
    description: "macOS permission to read, click, and type in other apps.",
    icon: IconAccessible,
  },
  screenRecording: {
    name: "Screen Recording",
    description:
      "macOS permission to see app windows. You may need to restart AgentOne after allowing it.",
    icon: IconScreenShare,
  },
};

export function ComputerUsePermissionRows() {
  const { permissions, refresh } = useComputerUsePermissions();

  if (!permissions) return null;

  return (Object.keys(PERMISSION_INFO) as ComputerUsePermission[]).map((permission) => {
    const { name, description, icon: Icon } = PERMISSION_INFO[permission];
    return (
      <Fragment key={permission}>
        <Separator />
        <Item size="xs">
          <ItemMedia variant="icon">
            <Icon />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>{name}</ItemTitle>
            <ItemDescription className="line-clamp-3">{description}</ItemDescription>
          </ItemContent>
          <ItemActions>
            {permissions[permission] ? (
              <Badge variant="secondary">
                <IconCircleCheck data-icon="inline-start" />
                Allowed
              </Badge>
            ) : (
              <Button
                size="sm"
                variant="outline"
                aria-label={`Allow ${name}`}
                onClick={() => {
                  requestComputerUsePermission(permission)
                    .then(refresh)
                    .catch((error: unknown) => {
                      logger.error(`Failed to request ${permission} permission:`, error);
                    });
                }}
              >
                Allow
              </Button>
            )}
          </ItemActions>
        </Item>
      </Fragment>
    );
  });
}

export function NotificationSettingsButton() {
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => {
        void openNotificationSettings().then((opened) => {
          if (opened) return;
          toast.info("Couldn't open notification settings", {
            description: "Open your system settings and allow notifications for AgentOne.",
          });
        });
      }}
    >
      <IconExternalLink data-icon="inline-start" />
      Open Settings
    </Button>
  );
}
