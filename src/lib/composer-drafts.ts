import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

const STORAGE_KEY = "agent-one-chat-input-drafts";
const MAX_STORAGE_BYTES = 500 * 1024;
const MAX_DRAFT_LENGTH = 20_000;

type ComposerDraft = { text: string; savedAt: number };
type ComposerDrafts = Record<string, ComposerDraft>;

const getDrafts = (): ComposerDrafts => {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (!stored) return {};
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([, value]) =>
          value &&
          typeof value === "object" &&
          !Array.isArray(value) &&
          typeof (value as ComposerDraft).text === "string" &&
          typeof (value as ComposerDraft).savedAt === "number",
      ),
    ) as ComposerDrafts;
  } catch {
    return {};
  }
};

const saveDrafts = (drafts: ComposerDrafts) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
  } catch (error) {
    logger.verbose("Failed to save composer drafts:", error);
  }
};

export const loadComposerDraft = (chatId: string): string => getDrafts()[chatId]?.text ?? "";

export const saveComposerDraft = (chatId: string, text: string) => {
  if (text.length > MAX_DRAFT_LENGTH) return;
  const drafts = getDrafts();
  if (text) drafts[chatId] = { text, savedAt: Date.now() };
  else delete drafts[chatId];

  while (JSON.stringify(drafts).length > MAX_STORAGE_BYTES) {
    const oldestKey = Object.entries(drafts).sort(
      ([, first], [, second]) => first.savedAt - second.savedAt,
    )[0]?.[0];
    if (!oldestKey) break;
    delete drafts[oldestKey];
  }
  saveDrafts(drafts);
};
