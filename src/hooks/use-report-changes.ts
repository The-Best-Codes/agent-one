import { useEffect } from "react";

export function useReportChanges(
  hasChanges: boolean,
  setHasChanges: (hasChanges: boolean) => void,
) {
  useEffect(() => {
    setHasChanges(hasChanges);
    return () => setHasChanges(false);
  }, [hasChanges, setHasChanges]);
}
