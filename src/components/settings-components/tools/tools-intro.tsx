import { IconBulb, IconClock } from "@tabler/icons-react";
import { Link } from "react-router";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function ToolsIntro() {
  return (
    <Alert>
      <IconBulb />
      <AlertTitle>Add more tools</AlertTitle>
      <AlertDescription>
        Browse <Link to="/extensions">Extensions</Link> to add more tools and capabilities.
      </AlertDescription>
    </Alert>
  );
}

export function ScheduledAgentsNote() {
  return (
    <Alert>
      <IconClock />
      <AlertTitle>Looking for your scheduled agents?</AlertTitle>
      <AlertDescription>
        Create, edit, and run them on the <Link to="/scheduled-agents">Scheduled Agents</Link> page.
      </AlertDescription>
    </Alert>
  );
}
