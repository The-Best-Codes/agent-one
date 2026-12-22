import { useAtomValue } from "jotai";
import { useEffect } from "react";

import { useMediaQuery } from "@/hooks/use-media-query";
import { FONT_CLASSES, loadCustomFontFace, resolveFontSetting } from "@/lib/custom-fonts";
import { getResolvedTheme, SYSTEM_DARK_QUERY } from "@/lib/get-resolved-theme";
import { activeCustomFontAtom, appearanceAtoms } from "@/lib/jotai/appearance-atoms";
import { jsonParseCatch } from "@/lib/json-parse-catch";
import { getLogger } from "@/lib/logger";
import { SETTINGS } from "@/lib/settings/definitions";

const logger = getLogger(import.meta.url);

const PRIMARY_COLOR_THEMES = Object.keys(SETTINGS.COLOR_THEME.options).filter(
  (option) => option !== "default",
);
const UI_TINTS = Object.keys(SETTINGS.UI_TINT.options).filter((option) => option !== "default");

const UI_TINT_STRENGTHS: Record<number, string> = {
  1: "2%",
  2: "4%",
  3: "6%",
  4: "8%",
  5: "10%",
  6: "12%",
  7: "14%",
  8: "16%",
  9: "18%",
  10: "20%",
};

export function ThemeRegistry() {
  const rawTheme = useAtomValue(appearanceAtoms.THEME);
  const rawColorTheme = useAtomValue(appearanceAtoms.COLOR_THEME);
  const rawUiTint = useAtomValue(appearanceAtoms.UI_TINT);
  const rawUiTintStrength = useAtomValue(appearanceAtoms.UI_TINT_STRENGTH);
  const rawRoundness = useAtomValue(appearanceAtoms.ROUNDNESS);
  const rawFont = useAtomValue(appearanceAtoms.FONT);
  const rawTextScale = useAtomValue(appearanceAtoms.TEXT_SCALE);
  const activeCustomFont = useAtomValue(activeCustomFontAtom);
  const systemDark = useMediaQuery(SYSTEM_DARK_QUERY);

  const theme = jsonParseCatch(rawTheme);
  const colorTheme = jsonParseCatch(rawColorTheme);
  const uiTint = jsonParseCatch(rawUiTint);
  const uiTintStrength = rawUiTintStrength;
  const roundness = jsonParseCatch(rawRoundness);
  const font = resolveFontSetting(jsonParseCatch(rawFont));
  const textScale = jsonParseCatch(rawTextScale);

  useEffect(() => {
    // Handle theme
    const root = document.documentElement;
    const resolvedTheme = getResolvedTheme(theme, systemDark);

    root.classList.remove("light", "dark");
    root.classList.add(resolvedTheme);
    root.setAttribute("data-theme", resolvedTheme);

    // Handle color theme
    root.classList.remove(...PRIMARY_COLOR_THEMES);
    if (colorTheme && colorTheme !== "default") {
      root.classList.add(colorTheme);
    }
    root.setAttribute("data-color-theme", colorTheme || "default");

    root.classList.remove(...UI_TINTS.map((name) => `ui-tint-${name}`));
    if (uiTint && uiTint !== "default") {
      root.classList.add(`ui-tint-${uiTint}`);
    }
    root.setAttribute("data-ui-tint", uiTint || "default");

    const resolvedUiTintStrength =
      typeof uiTintStrength === "number" && uiTintStrength in UI_TINT_STRENGTHS
        ? UI_TINT_STRENGTHS[uiTintStrength]
        : UI_TINT_STRENGTHS[3];
    root.style.setProperty(
      "--ui-tint-strength",
      uiTint && uiTint !== "default" ? resolvedUiTintStrength : "0%",
    );
    root.setAttribute("data-ui-tint-strength", String(uiTintStrength || 3));

    // Handle roundness
    root.classList.remove(
      "theme-radius-none",
      "theme-radius-sm",
      "theme-radius-md",
      "theme-radius-lg",
    );
    root.classList.add(`theme-radius-${roundness || "md"}`);
    root.setAttribute("data-roundness", roundness || "md");

    // Handle font
    root.classList.remove(...Object.values(FONT_CLASSES), "font-custom");
    root.classList.add(activeCustomFont ? "font-custom" : FONT_CLASSES[font]);
    root.setAttribute("data-font", activeCustomFont ? "custom" : font);

    root.classList.remove("text-xs", "text-sm", "text-md", "text-lg", "text-xl", "text-2xl");
    root.classList.add(`text-${textScale || "md"}`);
    root.setAttribute("data-text-scale", textScale || "md");
  }, [
    theme,
    systemDark,
    colorTheme,
    uiTint,
    uiTintStrength,
    roundness,
    font,
    activeCustomFont,
    textScale,
  ]);

  useEffect(() => {
    if (!activeCustomFont) return;

    const fontFace = loadCustomFontFace(activeCustomFont).catch((error) => {
      logger.warn("Failed to load custom font", error);
      return null;
    });
    void fontFace.then((face) => face && document.fonts.add(face));
    return () => void fontFace.then((face) => face && document.fonts.delete(face));
  }, [activeCustomFont]);

  return null;
}
