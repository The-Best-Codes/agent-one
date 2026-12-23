import { invoke } from "@tauri-apps/api/core";

export interface BrowserTabBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

const withViewport = (bounds: BrowserTabBounds) => ({
  ...bounds,
  viewportHeight: window.innerHeight,
});

export type BrowserHistoryAction = "back" | "forward" | "reload" | "stop";

export type BrowserLoadErrorKind =
  | "offline"
  | "dns"
  | "connection"
  | "timeout"
  | "certificate"
  | "other";

export interface BrowserLoadError {
  url: string | null;
  kind: BrowserLoadErrorKind;
}

export interface BrowserNativeState {
  url: string | null;
  title: string | null;
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  loadError: BrowserLoadError | null;
}

export interface BrowserTabEvent {
  tabId: string;
  kind: "state" | "favicon" | "newTab" | "downloadStarted" | "downloadFinished" | "closed";
  url?: string;
  path?: string;
  success?: boolean;
  state?: BrowserNativeState;
  favicon?: string;
}

export const BROWSER_TAB_EVENT = "browser-tab-event";

export const createBrowserTab = (
  tabId: string,
  url: string,
  bounds: BrowserTabBounds,
  visible: boolean,
  mobile: boolean,
) =>
  invoke<void>("browser_tab_create", {
    tabId,
    url,
    bounds: withViewport(bounds),
    visible,
    mobile,
  });

export const setBrowserTabMobile = (tabId: string, mobile: boolean) =>
  invoke<void>("browser_tab_set_mobile", { tabId, mobile });

export const setBrowserTabBounds = (tabId: string, bounds: BrowserTabBounds, visible?: boolean) =>
  invoke<void>("browser_tab_set_bounds", { tabId, bounds: withViewport(bounds), visible });

export const revealBrowserTab = (tabId: string, bounds: BrowserTabBounds) =>
  invoke<void>("browser_tab_reveal", { tabId, bounds: withViewport(bounds) });

export const setBrowserTabVisible = (tabId: string, visible: boolean) =>
  invoke<void>("browser_tab_set_visible", { tabId, visible });

export const captureBrowserTab = (tabId: string) =>
  invoke<string | null>("browser_tab_capture", { tabId });

export const screenshotBrowserTab = (tabId: string) =>
  invoke<string>("browser_tab_screenshot", { tabId });

export const navigateBrowserTab = (tabId: string, url: string) =>
  invoke<void>("browser_tab_navigate", { tabId, url });

export const browserTabHistory = (tabId: string, action: BrowserHistoryAction) =>
  invoke<void>("browser_tab_history", { tabId, action });

export const closeBrowserTab = (tabId: string) => invoke<void>("browser_tab_close", { tabId });

export const clearBrowserData = () => invoke<void>("browser_clear_data");

export const cancelBrowserDownload = (path: string) =>
  invoke<void>("browser_download_cancel", { path });

export const evalInBrowserTab = <T = unknown>(tabId: string, script: string, timeoutMs?: number) =>
  invoke<T>("browser_tab_eval", { tabId, script, timeoutMs });

export interface BrowserAdBlockStatus {
  enabled: boolean;
  ready: boolean;
  allowedSites: string[];
}

export const configureBrowserAdBlock = (enabled: boolean, allowedSites: string[]) =>
  invoke<BrowserAdBlockStatus>("browser_adblock_configure", { enabled, allowedSites });

export function adBlockSiteOf(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  try {
    const { hostname } = new URL(
      /^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`,
    );
    const host = hostname
      .toLowerCase()
      .replace(/\.$/, "")
      .replace(/^www\./, "");
    return host || null;
  } catch {
    return null;
  }
}

export function isHostOnSite(host: string, site: string) {
  return host === site || host.endsWith(`.${site}`);
}

export const BLANK_PAGE_URL = "about:blank";

function isIpv6Address(value: string) {
  return /^[\da-f:.]*:[\da-f:.]*$/i.test(value) && URL.canParse(`http://[${value}]`);
}

export function normalizeBrowserUrl(input: string): string {
  const value = input.trim();
  if (!value || value === BLANK_PAGE_URL) return BLANK_PAGE_URL;
  if (/^https?:\/\//i.test(value)) return value;
  if (/\s/.test(value)) return `https://duckduckgo.com/?q=${encodeURIComponent(value)}`;
  if (isIpv6Address(value)) return `http://[${value}]`;
  if (/^[a-z][a-z\d+.-]*:/i.test(value) && !/^[^\s/:]+:\d+([/?#]|$)/.test(value)) return value;
  if (/^(localhost|\d{1,3}(\.\d{1,3}){3}|\[[\da-f:.]+\])(:\d+)?([/?#]|$)/i.test(value)) {
    return `http://${value}`;
  }
  if (/^[^\s/]+\.[^\s/]+/.test(value) && !/^[\d.]+$/.test(value)) return `https://${value}`;
  return `https://duckduckgo.com/?q=${encodeURIComponent(value)}`;
}

export function isWebUrl(url: string | undefined): url is string {
  if (!url) return false;
  try {
    const { protocol } = new URL(url);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

export const UNSUPPORTED_URL_MESSAGE =
  "Only web pages (http and https) can be opened in the browser.";

export function isOpenableUrl(url: string) {
  return url === BLANK_PAGE_URL || isWebUrl(url);
}

export function displayUrl(url: string) {
  if (url === BLANK_PAGE_URL) return "";
  return url;
}

const PAGE_HELPERS = String.raw`
const refs = (() => {
  const key = "__agentOneRefs";
  if (!window[key]) Object.defineProperty(window, key, { value: { map: new Map(), next: 1 }, configurable: true });
  return window[key];
})();

const getElement = (ref) => {
  const element = refs.map.get(ref)?.deref();
  if (!element || !element.isConnected) {
    throw new Error("Element ref " + ref + " is no longer on the page. Take a new snapshot to get fresh refs.");
  }
  return element;
};

const center = (element) => {
  element.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
  const rect = element.getBoundingClientRect();
  return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
};

const pointer = (element, type, point, extra = {}) => {
  const init = { bubbles: true, cancelable: true, composed: true, view: window, ...point, ...extra };
  const event = type.startsWith("pointer")
    ? new PointerEvent(type, { pointerId: 1, pointerType: "mouse", isPrimary: true, ...init })
    : new MouseEvent(type, init);
  element.dispatchEvent(event);
};

const isFormField = (element) => ["input", "textarea", "select"].includes(element.localName);

const describe = (element) =>
  (
    element.getAttribute("aria-label") ||
    (isFormField(element)
      ? [...(element.labels || [])].map((label) => label.innerText).join(" ") ||
        element.getAttribute("placeholder") ||
        element.getAttribute("name")
      : element.innerText) ||
    element.getAttribute("title") ||
    (element.localName === "input" ? (element.type || "text") + " field" : element.localName)
  )
    .toString()
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 80);

const settle = () => new Promise((resolve) => setTimeout(resolve, 150));
`;

const SNAPSHOT_BODY = String.raw`
const maxLength = __MAX_LENGTH__;
refs.map = new Map();
refs.next = 1;

const INTERACTIVE = new Set(["button", "link", "textbox", "searchbox", "combobox", "checkbox", "radio", "switch", "tab", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "slider", "spinbutton", "listbox", "treeitem"]);
const LANDMARKS = { header: "banner", nav: "navigation", main: "main", aside: "complementary", footer: "contentinfo", form: "form", dialog: "dialog" };
const STRUCTURE_SELECTOR = "a[href], button, input, select, textarea, summary, img, iframe, h1, h2, h3, h4, h5, h6, [role], [onclick], [tabindex], [contenteditable], header, nav, main, aside, footer, form, dialog";
const SKIP = new Set(["script", "style", "noscript", "template", "svg", "head", "meta", "link"]);
const INPUT_ROLES = { checkbox: "checkbox", radio: "radio", range: "slider", number: "spinbutton", search: "searchbox", submit: "button", button: "button", reset: "button", image: "button", file: "file input", color: "color input", date: "date input", "datetime-local": "date input", time: "time input", month: "date input", week: "date input" };

const clean = (text, max = 120) => {
  const value = (text || "").replace(/\s+/g, " ").trim();
  return value.length > max ? value.slice(0, max - 1) + "…" : value;
};

const roleOf = (element) => {
  const explicit = element.getAttribute("role")?.split(/\s+/)[0];
  if (explicit) return explicit;
  const tag = element.localName;
  if (tag === "a" && element.hasAttribute("href")) return "link";
  if (tag === "button" || tag === "summary") return "button";
  if (tag === "select") return element.multiple ? "listbox" : "combobox";
  if (tag === "textarea") return "textbox";
  if (tag === "input") return element.type === "hidden" ? null : INPUT_ROLES[element.type] || "textbox";
  if (/^h[1-6]$/.test(tag)) return "heading";
  if (tag === "img") return "img";
  if (tag === "option") return "option";
  if (element.isContentEditable && !element.parentElement?.isContentEditable) return "textbox";
  return LANDMARKS[tag] || null;
};

const labelText = (element) => {
  const labelledBy = element.getAttribute("aria-labelledby");
  if (labelledBy) {
    const text = labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.innerText || "").join(" ");
    if (text.trim()) return text;
  }
  const aria = element.getAttribute("aria-label");
  if (aria) return aria;
  if (element.labels?.length) return [...element.labels].map((label) => label.innerText).join(" ");
  return "";
};

const nameOf = (element, role) => {
  const label = labelText(element);
  if (label.trim()) return clean(label);
  if (element.localName === "img") return clean(element.alt || element.title);
  if (element.localName === "input" && ["submit", "button", "reset"].includes(element.type)) return clean(element.value);
  if (["textbox", "searchbox", "combobox", "spinbutton"].includes(role)) return clean(element.placeholder || element.title);
  return clean(element.innerText || element.textContent || element.title || element.getAttribute("alt"));
};

const isHidden = (element) => {
  if (element.hidden || element.getAttribute("aria-hidden") === "true") return true;
  const style = getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") return true;
  if (style.display === "contents") return false;
  const rect = element.getBoundingClientRect();
  return rect.width === 0 && rect.height === 0 && style.overflow !== "visible";
};

const isClickable = (element) =>
  element.hasAttribute("onclick") ||
  (element.tabIndex >= 0 && element.hasAttribute("tabindex") && getComputedStyle(element).cursor === "pointer");

const lines = [];
let length = 0;
let truncated = false;

const push = (line) => {
  if (truncated) return;
  if (length + line.length + 1 > maxLength) {
    truncated = true;
    return;
  }
  lines.push(line);
  length += line.length + 1;
};

const describeState = (element, role) => {
  const parts = [];
  if (element.disabled || element.getAttribute("aria-disabled") === "true") parts.push("disabled");
  if (role === "checkbox" || role === "radio" || role === "switch") {
    const checked = element.checked ?? element.getAttribute("aria-checked") === "true";
    parts.push(checked ? "checked" : "unchecked");
  }
  if (element.getAttribute("aria-expanded")) parts.push(element.getAttribute("aria-expanded") === "true" ? "expanded" : "collapsed");
  if (element.getAttribute("aria-selected") === "true" || (role === "option" && element.selected)) parts.push("selected");
  if (["textbox", "searchbox", "spinbutton"].includes(role)) {
    const value = element.isContentEditable ? element.innerText : element.value;
    if (element.type === "password") parts.push(value ? "value=(hidden)" : "empty");
    else if (value) parts.push("value=" + JSON.stringify(clean(value, 200)));
  }
  if (role === "combobox" && element.localName === "select") {
    const selected = [...element.selectedOptions].map((option) => option.label).join(", ");
    parts.push("value=" + JSON.stringify(clean(selected)));
    parts.push("options=" + JSON.stringify([...element.options].slice(0, 30).map((option) => clean(option.label, 40))));
  }
  if (role === "link") {
    const href = element.getAttribute("href");
    if (href && !href.startsWith("javascript:")) parts.push("-> " + clean(element.href, 150));
  }
  return parts.length ? " " + parts.join(" ") : "";
};

const addRef = (element) => {
  const ref = refs.next++;
  refs.map.set(ref, new WeakRef(element));
  return ref;
};

const visit = (node, depth) => {
  if (truncated) return;
  if (node.nodeType === Node.TEXT_NODE) {
    const text = clean(node.textContent, 300);
    if (text) push("  ".repeat(depth) + "- text: " + text);
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const element = node;
  const tag = element.localName;
  if (SKIP.has(tag) || isHidden(element)) return;

  if (tag === "iframe") {
    let doc = null;
    try {
      doc = element.contentDocument;
    } catch {}
    if (doc?.body) visit(doc.body, depth);
    else push("  ".repeat(depth) + "- iframe " + JSON.stringify(clean(element.title || element.src, 80)) + " (contents can't be read)");
    return;
  }

  const role = roleOf(element);
  const indent = "  ".repeat(depth);

  if (role && (INTERACTIVE.has(role) || role.endsWith(" input")) || (!role && isClickable(element))) {
    const shownRole = role || "clickable";
    const ref = addRef(element);
    push(indent + "- " + shownRole + " " + JSON.stringify(nameOf(element, shownRole)) + " [ref=" + ref + "]" + describeState(element, shownRole));
    if (role === "listbox" || (role === "combobox" && tag !== "select") || role === "tab" || !role) {
      for (const child of element.childNodes) visit(child, depth + 1);
    }
    return;
  }

  if (role === "heading") {
    const level = tag.startsWith("h") ? tag.slice(1) : element.getAttribute("aria-level") || "2";
    push(indent + "- heading " + JSON.stringify(clean(element.innerText, 200)) + " [level=" + level + "]");
    return;
  }

  if (role === "img") {
    const name = nameOf(element, role);
    if (name) push(indent + "- img " + JSON.stringify(name));
    return;
  }

  if (!role && !element.shadowRoot && !element.querySelector(STRUCTURE_SELECTOR)) {
    const text = clean(element.innerText, 600);
    if (text) push(indent + "- text: " + text);
    return;
  }

  let childDepth = depth;
  if (role && Object.values(LANDMARKS).includes(role)) {
    const name = labelText(element);
    push(indent + "- " + role + (name ? " " + JSON.stringify(clean(name)) : "") + ":");
    childDepth = depth + 1;
  }

  const children = element.shadowRoot ? [...element.shadowRoot.childNodes, ...element.childNodes] : element.childNodes;
  for (const child of children) visit(child, childDepth);
};

if (document.body) visit(document.body, 0);

return {
  title: document.title,
  url: location.href,
  content: lines.join("\n"),
  truncated,
};
`;

const TEXT_BODY = String.raw`
const offset = __OFFSET__;
const maxLength = __MAX_LENGTH__;
const text = (document.body?.innerText || "").replace(/\n{3,}/g, "\n\n");
const content = text.slice(offset, offset + maxLength);
return {
  title: document.title,
  url: location.href,
  content,
  totalLength: text.length,
  nextOffset: offset + content.length < text.length ? offset + content.length : null,
};
`;

const ACTION_BODY = String.raw`
const action = __ACTION__;
const target = action.ref === undefined ? null : getElement(action.ref);
if (["click", "type", "select", "check", "uncheck"].includes(action.type) && target.matches(":disabled")) {
  throw new Error(JSON.stringify(describe(target)) + " is disabled.");
}

switch (action.type) {
  case "click": {
    if (target.localName === "a" && target.target === "_blank" && /^https?:/.test(target.href)) {
      return { newTabUrl: target.href };
    }
    const point = center(target);
    const extra = { detail: action.clickCount || 1 };
    pointer(target, "pointerover", point);
    pointer(target, "mouseover", point);
    pointer(target, "pointerdown", point, extra);
    pointer(target, "mousedown", point, extra);
    if (typeof target.focus === "function") target.focus({ preventScroll: true });
    pointer(target, "pointerup", point, extra);
    pointer(target, "mouseup", point, extra);
    target.click();
    if (action.clickCount === 2) pointer(target, "dblclick", point, { detail: 2 });
    await settle();
    const protocol = target.closest("a[href]")?.protocol;
    const opensApp = protocol && !["http:", "https:", "javascript:", "blob:", "data:", "about:"].includes(protocol);
    return {
      message: "Clicked " + JSON.stringify(describe(target)) + "." + (opensApp ? " This browser doesn't open " + protocol + " links." : ""),
    };
  }
  case "hover": {
    const point = center(target);
    for (const type of ["pointerover", "pointerenter", "mouseover", "mouseenter", "pointermove", "mousemove"]) {
      pointer(target, type, point);
    }
    await settle();
    return { message: "Hovered over " + JSON.stringify(describe(target)) + "." };
  }
  case "type": {
    if (target.localName === "input" && target.type === "file") {
      throw new Error("Files can't be chosen by typing. Ask the user to choose the file.");
    }
    if (target.readOnly) throw new Error(JSON.stringify(describe(target)) + " is read-only.");
    center(target);
    target.focus({ preventScroll: true });
    const isField = target.localName === "input" || target.localName === "textarea";
    if (isField) {
      target.select?.();
    } else if (target.isContentEditable) {
      const range = document.createRange();
      range.selectNodeContents(target);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    } else {
      throw new Error("That element can't be typed into. Pick a textbox from the snapshot.");
    }
    const inserted = action.text === "" ? document.execCommand("delete") : document.execCommand("insertText", false, action.text);
    const current = isField ? target.value : target.innerText;
    if (!inserted || (isField && current !== action.text)) {
      if (isField) {
        const prototype = target.localName === "input" ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
        Object.getOwnPropertyDescriptor(prototype, "value").set.call(target, action.text);
        if (action.text && !target.value) {
          throw new Error("This " + target.type + " field doesn't accept " + JSON.stringify(action.text) + ".");
        }
      } else {
        target.innerText = action.text;
      }
      target.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "insertText", data: action.text }));
    }
    target.dispatchEvent(new Event("change", { bubbles: true }));
    if (action.submit) {
      const keyInit = { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true, composed: true };
      const proceed = target.dispatchEvent(new KeyboardEvent("keydown", keyInit));
      target.dispatchEvent(new KeyboardEvent("keypress", keyInit));
      target.dispatchEvent(new KeyboardEvent("keyup", keyInit));
      if (proceed && target.form && target.localName === "input") target.form.requestSubmit();
    }
    await settle();
    return { message: "Typed into " + JSON.stringify(describe(target)) + (action.submit ? " and submitted." : ".") };
  }
  case "select": {
    if (target.localName !== "select") {
      throw new Error("select only works on <select> dropdowns. Click custom dropdowns open, then click the option.");
    }
    const wanted = String(action.text).trim().toLowerCase();
    const option = [...target.options].find(
      (candidate) => candidate.value.toLowerCase() === wanted || candidate.label.trim().toLowerCase() === wanted,
    );
    if (!option) throw new Error("No option matches " + JSON.stringify(action.text) + ".");
    if (option.matches(":disabled")) throw new Error("The option " + JSON.stringify(option.label) + " is disabled.");
    target.focus({ preventScroll: true });
    target.value = option.value;
    target.dispatchEvent(new Event("input", { bubbles: true }));
    target.dispatchEvent(new Event("change", { bubbles: true }));
    await settle();
    return { message: "Selected " + JSON.stringify(option.label) + "." };
  }
  case "check":
  case "uncheck": {
    const wanted = action.type === "check";
    const checked = target.checked ?? target.getAttribute("aria-checked") === "true";
    if (checked !== wanted) {
      center(target);
      target.click();
      await settle();
      if (target.checked === !wanted) {
        throw new Error(JSON.stringify(describe(target)) + " is still " + (wanted ? "unchecked" : "checked") + ".");
      }
    }
    return { message: (wanted ? "Checked " : "Unchecked ") + JSON.stringify(describe(target)) + "." };
  }
  case "pressKey": {
    const element = target || document.activeElement || document.body;
    const key = action.key;
    const named = { Enter: 13, Tab: 9, Escape: 27, Backspace: 8, Delete: 46, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Space: 32, " ": 32, Home: 36, End: 35, PageUp: 33, PageDown: 34 };
    const keyCode = named[key] || (key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0);
    const keyInit = {
      key: key === "Space" ? " " : key,
      code: key.length === 1 ? (/[a-z]/i.test(key) ? "Key" + key.toUpperCase() : /\d/.test(key) ? "Digit" + key : key) : key,
      keyCode,
      which: keyCode,
      bubbles: true,
      cancelable: true,
      composed: true,
      ctrlKey: !!action.modifiers?.includes("ctrl"),
      metaKey: !!action.modifiers?.includes("meta"),
      altKey: !!action.modifiers?.includes("alt"),
      shiftKey: !!action.modifiers?.includes("shift"),
    };
    if (target) target.focus({ preventScroll: true });
    const pressed = keyInit.key;
    const printable = pressed.length === 1 && !keyInit.ctrlKey && !keyInit.metaKey && !keyInit.altKey;
    let proceed = element.dispatchEvent(new KeyboardEvent("keydown", keyInit));
    if (proceed && (printable || pressed === "Enter")) proceed = element.dispatchEvent(new KeyboardEvent("keypress", keyInit));
    if (proceed) {
      const nonText = new Set(["checkbox", "radio", "button", "submit", "reset", "image", "file", "color", "range", "hidden"]);
      const editable = element.isContentEditable || element.localName === "textarea" || (element.localName === "input" && !nonText.has(element.type));
      const scroller = document.scrollingElement || document.documentElement;
      const page = innerHeight * 0.9;
      const scrollBy = { ArrowDown: [0, 40], ArrowUp: [0, -40], ArrowLeft: [-40, 0], ArrowRight: [40, 0], PageDown: [0, page], PageUp: [0, -page], " ": [0, keyInit.shiftKey ? -page : page] };
      if (pressed === "Tab") {
        const items = [...document.querySelectorAll('a[href], button, input, select, textarea, summary, iframe, [tabindex], [contenteditable]')].filter(
          (node) => node.tabIndex >= 0 && !node.disabled && node.type !== "hidden" && node.getClientRects().length > 0,
        );
        const index = items.indexOf(element);
        const step = keyInit.shiftKey ? -1 : 1;
        const next = items[index === -1 ? (step > 0 ? 0 : items.length - 1) : (index + step + items.length) % items.length];
        if (next) {
          next.focus();
          if (next.localName === "input" || next.localName === "textarea") next.select?.();
        }
      } else if (editable) {
        if (printable) document.execCommand("insertText", false, pressed);
        else if (pressed === "Backspace") document.execCommand("delete");
        else if (pressed === "Delete") document.execCommand("forwardDelete");
        else if (pressed === "Enter" && element.localName === "input") element.form?.requestSubmit();
        else if (pressed === "Enter" && element.localName === "textarea") document.execCommand("insertText", false, "\n");
        else if (pressed === "Enter") document.execCommand("insertParagraph");
      } else if (pressed === "Enter" && element.matches("a[href], button, summary, input[type=submit], input[type=button], input[type=reset], input[type=image]")) {
        element.click();
      } else if (pressed === " " && element.matches("button, summary, input[type=checkbox], input[type=radio], input[type=submit], input[type=button], input[type=reset], input[type=image]")) {
        element.click();
      } else if (pressed === "Home" || pressed === "End") {
        scroller.scrollTo({ top: pressed === "Home" ? 0 : scroller.scrollHeight, behavior: "instant" });
      } else if (scrollBy[pressed] && element.localName !== "select") {
        scroller.scrollBy({ left: scrollBy[pressed][0], top: scrollBy[pressed][1], behavior: "instant" });
      }
    }
    element.dispatchEvent(new KeyboardEvent("keyup", keyInit));
    await settle();
    return { message: "Pressed " + key + "." };
  }
  case "scroll": {
    const amount = (action.pages || 1) * (target ? target.clientHeight || innerHeight : innerHeight) * 0.9;
    const delta = { up: [0, -amount], down: [0, amount], left: [-amount, 0], right: [amount, 0] }[action.direction || "down"];
    if (target && action.direction === undefined) {
      target.scrollIntoView({ block: "center", behavior: "instant" });
    } else {
      (target || document.scrollingElement || document.documentElement).scrollBy({ left: delta[0], top: delta[1], behavior: "instant" });
    }
    await settle();
    const root = document.scrollingElement || document.documentElement;
    return {
      message: "Scrolled. The page is now at " + Math.round(root.scrollTop) + " of " + Math.round(root.scrollHeight - root.clientHeight) + " pixels.",
    };
  }
  default:
    throw new Error("Unknown action " + action.type + ".");
}
`;

interface BrowserPageContent {
  title: string;
  url: string;
  content: string;
  truncated?: boolean;
  totalLength?: number;
  nextOffset?: number | null;
}

export type BrowserPageAction =
  | { type: "click"; ref: number; clickCount?: number }
  | { type: "hover"; ref: number }
  | { type: "type"; ref: number; text: string; submit?: boolean }
  | { type: "select"; ref: number; text: string }
  | { type: "check" | "uncheck"; ref: number }
  | { type: "pressKey"; key: string; ref?: number; modifiers?: string[] }
  | { type: "scroll"; ref?: number; direction?: "up" | "down" | "left" | "right"; pages?: number };

interface BrowserPageActionResult {
  message?: string;
  newTabUrl?: string;
}

export const snapshotBrowserTab = (tabId: string, maxLength: number) =>
  evalInBrowserTab<BrowserPageContent>(
    tabId,
    PAGE_HELPERS + SNAPSHOT_BODY.replace("__MAX_LENGTH__", String(maxLength)),
  );

export const readBrowserTabText = (tabId: string, offset: number, maxLength: number) =>
  evalInBrowserTab<BrowserPageContent>(
    tabId,
    TEXT_BODY.replace("__OFFSET__", String(offset)).replace("__MAX_LENGTH__", String(maxLength)),
  );

const NAVIGATED_AWAY_ERROR = "The page navigated away before the script finished.";
const TAB_CLOSED_ERROR = "The tab closed before the script finished.";

export const performBrowserPageAction = (tabId: string, action: BrowserPageAction) =>
  evalInBrowserTab<BrowserPageActionResult>(
    tabId,
    PAGE_HELPERS + ACTION_BODY.replace("__ACTION__", () => JSON.stringify(action)),
  ).catch((e: unknown): BrowserPageActionResult => {
    if (e === NAVIGATED_AWAY_ERROR) return { message: "Done. The page then went to a new page." };
    if (e === TAB_CLOSED_ERROR) return { message: "Done. The page then closed its tab." };
    throw e;
  });
