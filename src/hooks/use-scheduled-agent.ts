import { useEffect, useState } from "react";

import { getLogger } from "@/lib/logger";
import { listScheduledAgents, type ScheduledAgent } from "@/lib/scheduled-agents";

const logger = getLogger(import.meta.url);

let pendingAgents: Promise<ScheduledAgent[]> | undefined;

function loadScheduledAgents() {
  pendingAgents ??= listScheduledAgents().finally(() => {
    pendingAgents = undefined;
  });
  return pendingAgents;
}

export function useScheduledAgent(id: string | undefined) {
  const [agent, setAgent] = useState<ScheduledAgent>();

  useEffect(() => {
    if (!id) return;
    let isStale = false;
    loadScheduledAgents()
      .then((agents) => {
        if (!isStale) setAgent(agents.find((candidate) => candidate.id === id));
      })
      .catch((error) => logger.warn("Failed to load scheduled agent", error));
    return () => {
      isStale = true;
    };
  }, [id]);

  return agent?.id === id ? agent : undefined;
}
