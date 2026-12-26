import { fetch as tauriFetch } from "@tauri-apps/plugin-http";

// The Tauri HTTP plugin sends the webview origin unless Origin is "", and many provider APIs reject it.
export const providerFetch: typeof tauriFetch = (input, init) => {
  const headers = new Headers(
    init?.headers ?? (input instanceof Request ? input.headers : undefined),
  );

  if (!headers.has("Origin")) {
    headers.set("Origin", "");
  }

  return tauriFetch(input, { ...init, headers });
};
