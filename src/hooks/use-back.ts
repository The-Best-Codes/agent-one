import { useCallback } from "react";
import { useNavigate } from "react-router";

const getHistoryIndex = () => (window.history.state as { idx?: number } | null)?.idx ?? 0;

export function useBack() {
  const navigate = useNavigate();
  return useCallback(
    (fallback = "/chat") => {
      if (getHistoryIndex() > 0) {
        void navigate(-1);
      } else {
        void navigate(fallback, { replace: true });
      }
    },
    [navigate],
  );
}
