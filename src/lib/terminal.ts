import { Channel, invoke } from "@tauri-apps/api/core";
import { readText, writeText } from "@tauri-apps/plugin-clipboard-manager";
import { openUrl } from "@tauri-apps/plugin-opener";
import { platform } from "@tauri-apps/plugin-os";
import { Terminal } from "@termysh/web";

import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

const SCROLLBACK_LINES = 10_000;
const NON_NETWORK_PATH_PATTERN = /^(\/(?![\\/])|[a-z]:[\\/])/i;

export const getTerminalTheme = (resolvedTheme: string) =>
  resolvedTheme === "dark" ? "termy" : "termy-light";

function handleClipboardKeys(terminal: Terminal, readOnly: boolean, event: KeyboardEvent) {
  const isShortcut =
    platform() === "macos" ? event.metaKey : event.ctrlKey && (event.shiftKey || readOnly);
  if (!isShortcut || event.altKey) return;

  const key = event.key.toLowerCase();
  if (key === "c" && terminal.hasSelection()) {
    writeText(terminal.getSelection()).catch((error: unknown) =>
      logger.error("Failed to copy from terminal:", error),
    );
  } else if (key === "v" && !readOnly) {
    readText()
      .then((text) => terminal.paste(text))
      .catch((error: unknown) => logger.error("Failed to paste into terminal:", error));
  } else {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
}

export function createTerminal(parent: HTMLElement, { readOnly = false } = {}) {
  const terminal = new Terminal({
    fontSize: 13,
    padding: 12,
    scrollback: SCROLLBACK_LINES,
    allowTransparency: true,
    disableStdin: readOnly,
    convertEol: readOnly,
    linkHandler: {
      activate: (_event, uri) => {
        openUrl(uri).catch((error: unknown) => logger.error("Failed to open link:", error));
      },
    },
  });
  terminal.open(parent);
  terminal.element?.addEventListener(
    "keydown",
    (event) => handleClipboardKeys(terminal, readOnly, event),
    { capture: true },
  );
  terminal.ready.catch((error: unknown) => logger.error("Failed to load terminal:", error));
  return terminal;
}

function parseReportedCwd(reported: string) {
  try {
    const path = decodeURIComponent(reported).replace(/^\/(?=[a-z]:)/i, "");
    return NON_NETWORK_PATH_PATTERN.test(path) ? path : null;
  } catch {
    return null;
  }
}

interface TerminalSessionOptions {
  cwd: string | undefined;
  onCwdChange: (cwd: string) => void;
  onExit: () => void;
}

interface TerminalSession {
  terminal: Terminal;
  element: HTMLElement;
  send: (command: string, args?: Record<string, unknown>) => void;
}

const sessions = new Map<string, TerminalSession>();
let focusRequestId: string | null = null;

function startSession(
  id: string,
  host: HTMLElement,
  { cwd, onCwdChange, onExit }: TerminalSessionOptions,
) {
  const element = document.createElement("div");
  element.className = "size-full";
  host.append(element);
  const terminal = createTerminal(element);

  const onEvent = new Channel<ArrayBuffer | null>((data) => {
    if (!sessions.has(id)) return;
    if (data) terminal.write(new Uint8Array(data), () => void invoke("terminal_ack", { id }));
    else onExit();
  });

  let queue = terminal.ready.then(async () => {
    terminal.fit();
    applyFocusRequest(id);
    const { cols, rows } = terminal;
    try {
      await invoke("terminal_open", { id, cwd, cols, rows, onEvent });
    } catch (error) {
      logger.error("Failed to open terminal:", error);
      terminal.write("Couldn't open a terminal. Close this tab and try again.");
    }
  });
  const send: TerminalSession["send"] = (command, args) => {
    queue = queue
      .then(() => invoke<void>(command, { id, ...args }))
      .catch((error: unknown) => logger.error(`Failed to run ${command}:`, error));
  };
  terminal.onCwdChange((reported) => {
    const newCwd = parseReportedCwd(reported);
    if (newCwd) onCwdChange(newCwd);
  });
  terminal.onData((data) => send("terminal_write", { data }));
  terminal.onResize(({ cols, rows }) => send("terminal_resize", { cols, rows }));

  const session = { terminal, element, send };
  sessions.set(id, session);
  return session;
}

export function attachTerminalSession(
  id: string,
  host: HTMLElement,
  options: TerminalSessionOptions,
) {
  const { terminal, element } = sessions.get(id) ?? startSession(id, host, options);
  host.append(element);
  terminal.fit();
  terminal.setOptions({ scrollbar: false });
  terminal.setOptions({ scrollbar: true });
  applyFocusRequest(id);

  return () => {
    terminal.blur();
    element.remove();
    setTimeout(() => {
      if (focusRequestId === id && !element.isConnected) focusRequestId = null;
    });
  };
}

export function setTerminalSessionTheme(id: string, resolvedTheme: string) {
  sessions.get(id)?.terminal.setOptions({ theme: getTerminalTheme(resolvedTheme) });
}

function applyFocusRequest(id: string) {
  const session = sessions.get(id);
  if (focusRequestId !== id || !session?.element.isConnected || !session.terminal.textarea) return;
  session.terminal.focus();
  setTimeout(() => {
    if (focusRequestId === id) focusRequestId = null;
  });
}

export function focusTerminalSession(id: string) {
  focusRequestId = id;
  applyFocusRequest(id);
}

export function closeTerminalSession(id: string) {
  const session = sessions.get(id);
  if (!session) return;
  sessions.delete(id);
  session.send("terminal_close");
  session.terminal.dispose();
}
