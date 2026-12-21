import {
  IconAccessible,
  IconCircleCheck,
  IconExternalLink,
  IconScreenShare,
  type TablerIcon,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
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
    description: "Read, click, and type in other apps.",
    icon: IconAccessible,
  },
  screenRecording: {
    name: "Screen Recording",
    description:
      "See app windows and take screenshots. You may need to restart AgentOne after allowing it.",
    icon: IconScreenShare,
  },
};

export function ComputerUsePermissions() {
  const { permissions, refresh } = useComputerUsePermissions();

  if (!permissions) return null;

  return (
    <ItemGroup>
      {(Object.keys(PERMISSION_INFO) as ComputerUsePermission[]).map((permission) => {
        const { name, description, icon: Icon } = PERMISSION_INFO[permission];
        return (
          <Item key={permission} variant="outline" size="sm" role="listitem">
            <ItemMedia variant="icon">
              <Icon />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>{name}</ItemTitle>
              <ItemDescription>{description}</ItemDescription>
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
        );
      })}
    </ItemGroup>
  );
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
