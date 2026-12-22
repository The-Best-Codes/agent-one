import { useEffect, useState } from "react";

import { formatRelativeTime } from "@/lib/intl";

const UPDATE_INTERVAL_MS = 15_000;

export function RelativeTime({ timestamp }: { timestamp: number }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), UPDATE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  return formatRelativeTime(timestamp, now);
}
