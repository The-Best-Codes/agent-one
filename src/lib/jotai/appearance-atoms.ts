import { deepEqual } from "fast-equals";
import { type Atom, atom, type WritableAtom } from "jotai";

import { activeCustomFontIdAtom, customFontsAtom } from "@/lib/custom-fonts";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { DEFAULT_SETTINGS, type SettingValue } from "@/lib/settings/definitions";
import type { ChatBackgroundSettings } from "@/lib/settings/types";

type PreviewSettingKey =
  | "THEME"
  | "COLOR_THEME"
  | "UI_TINT"
  | "UI_TINT_STRENGTH"
  | "FONT"
  | "ROUNDNESS"
  | "TEXT_SCALE"
  | "CHAT_BACKGROUND";

type AppearanceValues = { [K in PreviewSettingKey]: SettingValue<K> } & {
  CUSTOM_FONT_ID: string | null;
};

export type AppearanceKey = keyof AppearanceValues;

type AppearanceDraft = Partial<AppearanceValues>;

interface AppearanceCustomizerState {
  draft: AppearanceDraft;
  returnTo?: string;
}

type SourceAtoms = {
  [K in AppearanceKey]: WritableAtom<AppearanceValues[K], [AppearanceValues[K]], void>;
};

const sourceAtoms: SourceAtoms = {
  THEME: settingAtoms.THEME,
  COLOR_THEME: settingAtoms.COLOR_THEME,
  UI_TINT: settingAtoms.UI_TINT,
  UI_TINT_STRENGTH: settingAtoms.UI_TINT_STRENGTH,
  FONT: settingAtoms.FONT,
  ROUNDNESS: settingAtoms.ROUNDNESS,
  TEXT_SCALE: settingAtoms.TEXT_SCALE,
  CHAT_BACKGROUND: settingAtoms.CHAT_BACKGROUND,
  CUSTOM_FONT_ID: activeCustomFontIdAtom,
};

const APPEARANCE_KEYS = Object.keys(sourceAtoms) as AppearanceKey[];

/** Non-null while the appearance customizer is open. Its draft overrides the saved settings. */
export const appearanceCustomizerAtom = atom<AppearanceCustomizerState | null>(null);

export const isCustomizingAppearanceAtom = atom((get) => get(appearanceCustomizerAtom) !== null);

function createAppearanceAtom<K extends AppearanceKey>(key: K) {
  const valueAtom = atom((get) => {
    const draft = get(appearanceCustomizerAtom)?.draft;
    return draft && key in draft ? (draft[key] as AppearanceValues[K]) : get(sourceAtoms[key]);
  });

  return atom(
    (get) => get(valueAtom),
    (
      get,
      set,
      update: AppearanceValues[K] | ((prev: AppearanceValues[K]) => AppearanceValues[K]),
    ) => {
      const next =
        typeof update === "function"
          ? (update as (prev: AppearanceValues[K]) => AppearanceValues[K])(get(valueAtom))
          : update;
      const state = get(appearanceCustomizerAtom);

      if (state) {
        set(appearanceCustomizerAtom, { ...state, draft: { ...state.draft, [key]: next } });
      } else {
        set(sourceAtoms[key], next);
      }
    },
  );
}

/** What the app shows right now: the customizer's draft while it's open, otherwise the saved settings. */
export const appearanceAtoms = {
  THEME: createAppearanceAtom("THEME"),
  COLOR_THEME: createAppearanceAtom("COLOR_THEME"),
  UI_TINT: createAppearanceAtom("UI_TINT"),
  UI_TINT_STRENGTH: createAppearanceAtom("UI_TINT_STRENGTH"),
  FONT: createAppearanceAtom("FONT"),
  ROUNDNESS: createAppearanceAtom("ROUNDNESS"),
  TEXT_SCALE: createAppearanceAtom("TEXT_SCALE"),
  CHAT_BACKGROUND: createAppearanceAtom("CHAT_BACKGROUND"),
  CUSTOM_FONT_ID: createAppearanceAtom("CUSTOM_FONT_ID"),
};

export const activeCustomFontAtom = atom((get) => {
  const fonts = get(customFontsAtom);
  const activeId = get(appearanceAtoms.CUSTOM_FONT_ID);
  return (Array.isArray(fonts) && fonts.find((font) => font?.id === activeId)) || null;
});

export const startAppearanceCustomizerAtom = atom(null, (_get, set, returnTo?: string) => {
  set(appearanceCustomizerAtom, { draft: {}, returnTo });
});

/** Closes the customizer, saving the draft when `save` is true. Returns where the customizer was opened from. */
export const finishAppearanceCustomizerAtom = atom(null, (get, set, save: boolean) => {
  const state = get(appearanceCustomizerAtom);
  if (!state) return null;

  set(appearanceCustomizerAtom, null);

  if (save) {
    for (const key of APPEARANCE_KEYS) {
      if (!(key in state.draft)) continue;
      const source = sourceAtoms[key] as WritableAtom<unknown, [unknown], void>;
      const value = state.draft[key];
      if (!deepEqual(value, get(source))) set(source, value);
    }
  }

  return state.returnTo;
});

const APPEARANCE_DEFAULTS: Omit<AppearanceValues, "CHAT_BACKGROUND"> = {
  THEME: DEFAULT_SETTINGS.THEME,
  COLOR_THEME: DEFAULT_SETTINGS.COLOR_THEME,
  UI_TINT: DEFAULT_SETTINGS.UI_TINT,
  UI_TINT_STRENGTH: DEFAULT_SETTINGS.UI_TINT_STRENGTH,
  FONT: DEFAULT_SETTINGS.FONT,
  ROUNDNESS: DEFAULT_SETTINGS.ROUNDNESS,
  TEXT_SCALE: DEFAULT_SETTINGS.TEXT_SCALE,
  CUSTOM_FONT_ID: null,
};

function getAppearanceDefault<K extends AppearanceKey>(
  key: K,
  current: AppearanceValues[K],
): AppearanceValues[K] {
  if (key !== "CHAT_BACKGROUND") {
    return APPEARANCE_DEFAULTS[
      key as Exclude<AppearanceKey, "CHAT_BACKGROUND">
    ] as AppearanceValues[K];
  }

  const chatBackground = current as ChatBackgroundSettings;
  return {
    ...DEFAULT_SETTINGS.CHAT_BACKGROUND,
    customUrls: chatBackground.customUrls ?? [],
    customThumbnails: chatBackground.customThumbnails ?? {},
  } as AppearanceValues[K];
}

/** True when every given key already shows its default. Custom backgrounds and fonts don't count. */
export const isAppearanceDefaultAtom = (keys: readonly AppearanceKey[]) =>
  atom((get) =>
    keys.every((key) => {
      const current = get(appearanceAtoms[key] as Atom<AppearanceValues[typeof key]>);
      return deepEqual(current, getAppearanceDefault(key, current));
    }),
  );

/** Puts the given keys back to their defaults, keeping custom backgrounds and fonts in their lists. */
export const resetAppearanceAtom = atom(null, (get, set, keys: readonly AppearanceKey[]) => {
  for (const key of keys) {
    const valueAtom = appearanceAtoms[key] as WritableAtom<
      AppearanceValues[typeof key],
      [AppearanceValues[typeof key]],
      void
    >;
    set(valueAtom, getAppearanceDefault(key, get(valueAtom)));
  }
});

export const resetAllAppearanceAtom = atom(null, (_get, set) => {
  set(resetAppearanceAtom, APPEARANCE_KEYS);
});

/**
 * Adding or removing a custom background changes the saved list right away, even while previewing,
 * so a Cancel never leaves an image file behind that no setting points to.
 */
export const updateChatBackgroundLibraryAtom = atom(
  null,
  (get, set, update: (prev: ChatBackgroundSettings) => ChatBackgroundSettings) => {
    set(settingAtoms.CHAT_BACKGROUND, update);

    const state = get(appearanceCustomizerAtom);
    const draftBackground = state?.draft.CHAT_BACKGROUND;
    if (state && draftBackground) {
      set(appearanceCustomizerAtom, {
        ...state,
        draft: { ...state.draft, CHAT_BACKGROUND: update(draftBackground) },
      });
    }
  },
);

/** Like the background list, removing a custom font applies right away. */
export const removeCustomFontAtom = atom(null, (get, set, fontId: string) => {
  const fonts = get(customFontsAtom);
  set(
    customFontsAtom,
    (Array.isArray(fonts) ? fonts : []).filter((font) => font.id !== fontId),
  );

  if (get(activeCustomFontIdAtom) === fontId) set(activeCustomFontIdAtom, null);

  const state = get(appearanceCustomizerAtom);
  if (state?.draft.CUSTOM_FONT_ID === fontId) {
    set(appearanceCustomizerAtom, { ...state, draft: { ...state.draft, CUSTOM_FONT_ID: null } });
  }
});
