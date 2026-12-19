import {
  IconBan,
  IconCheck,
  IconChevronDown,
  IconTextSize,
  IconTrash,
  IconUpload,
  IconX,
} from "@tabler/icons-react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import ThemeToggle from "@/components/theme/toggle-menu";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cssImageUrl, getChatBackgroundThumbnailUrl } from "@/lib/chat-backgrounds";
import {
  FONT_CLASSES,
  type CustomFont,
  customFontsAtom,
  deleteCustomFontFile,
  importCustomFonts,
  resolveFontSetting,
} from "@/lib/custom-fonts";
import {
  activeCustomFontAtom,
  appearanceAtoms,
  removeCustomFontAtom,
  startAppearanceCustomizerAtom,
} from "@/lib/jotai/appearance-atoms";
import { SETTINGS, type SettingValue } from "@/lib/settings/definitions";
import { cn } from "@/lib/utils";

const COLOR_CLASSES: Record<SettingValue<"COLOR_THEME">, string> = {
  default:
    "bg-[oklch(0.205_0_0)] dark:bg-[oklch(0.922_0_0)] hover:bg-[oklch(0.205_0_0)] dark:hover:bg-[oklch(0.922_0_0)] text-white dark:text-black",
  amber:
    "bg-[oklch(0.555_0.163_48.998)] dark:bg-[oklch(0.473_0.137_46.201)] hover:bg-[oklch(0.555_0.163_48.998)] dark:hover:bg-[oklch(0.473_0.137_46.201)] text-white",
  blue: "bg-[oklch(0.488_0.243_264.376)] dark:bg-[oklch(0.424_0.199_265.638)] hover:bg-[oklch(0.488_0.243_264.376)] dark:hover:bg-[oklch(0.424_0.199_265.638)] text-white",
  cyan: "bg-[oklch(0.52_0.105_223.128)] dark:bg-[oklch(0.45_0.085_224.283)] hover:bg-[oklch(0.52_0.105_223.128)] dark:hover:bg-[oklch(0.45_0.085_224.283)] text-white",
  emerald:
    "bg-[oklch(0.508_0.118_165.612)] dark:bg-[oklch(0.432_0.095_166.913)] hover:bg-[oklch(0.508_0.118_165.612)] dark:hover:bg-[oklch(0.432_0.095_166.913)] text-white",
  fuchsia:
    "bg-[oklch(0.518_0.253_323.949)] dark:bg-[oklch(0.452_0.211_324.591)] hover:bg-[oklch(0.518_0.253_323.949)] dark:hover:bg-[oklch(0.452_0.211_324.591)] text-white",
  green:
    "bg-[oklch(0.527_0.154_150.069)] dark:bg-[oklch(0.448_0.119_151.328)] hover:bg-[oklch(0.527_0.154_150.069)] dark:hover:bg-[oklch(0.448_0.119_151.328)] text-white",
  indigo:
    "bg-[oklch(0.457_0.24_277.023)] dark:bg-[oklch(0.398_0.195_277.366)] hover:bg-[oklch(0.457_0.24_277.023)] dark:hover:bg-[oklch(0.398_0.195_277.366)] text-white",
  lime: "bg-[oklch(0.841_0.238_128.85)] dark:bg-[oklch(0.768_0.233_130.85)] hover:bg-[oklch(0.841_0.238_128.85)] dark:hover:bg-[oklch(0.768_0.233_130.85)] text-black",
  orange:
    "bg-[oklch(0.553_0.195_38.402)] dark:bg-[oklch(0.47_0.157_37.304)] hover:bg-[oklch(0.553_0.195_38.402)] dark:hover:bg-[oklch(0.47_0.157_37.304)] text-white",
  pink: "bg-[oklch(0.525_0.223_3.958)] dark:bg-[oklch(0.459_0.187_3.815)] hover:bg-[oklch(0.525_0.223_3.958)] dark:hover:bg-[oklch(0.459_0.187_3.815)] text-white",
  purple:
    "bg-[oklch(0.496_0.265_301.924)] dark:bg-[oklch(0.438_0.218_303.724)] hover:bg-[oklch(0.496_0.265_301.924)] dark:hover:bg-[oklch(0.438_0.218_303.724)] text-white",
  red: "bg-[oklch(0.505_0.213_27.518)] dark:bg-[oklch(0.444_0.177_26.899)] hover:bg-[oklch(0.505_0.213_27.518)] dark:hover:bg-[oklch(0.444_0.177_26.899)] text-white",
  rose: "bg-[oklch(0.514_0.222_16.935)] dark:bg-[oklch(0.455_0.188_13.697)] hover:bg-[oklch(0.514_0.222_16.935)] dark:hover:bg-[oklch(0.455_0.188_13.697)] text-white",
  sky: "bg-[oklch(0.5_0.134_242.749)] dark:bg-[oklch(0.443_0.11_240.79)] hover:bg-[oklch(0.5_0.134_242.749)] dark:hover:bg-[oklch(0.443_0.11_240.79)] text-white",
  teal: "bg-[oklch(0.511_0.096_186.391)] dark:bg-[oklch(0.437_0.078_188.216)] hover:bg-[oklch(0.511_0.096_186.391)] dark:hover:bg-[oklch(0.437_0.078_188.216)] text-white",
  violet:
    "bg-[oklch(0.491_0.27_292.581)] dark:bg-[oklch(0.432_0.232_292.759)] hover:bg-[oklch(0.491_0.27_292.581)] dark:hover:bg-[oklch(0.432_0.232_292.759)] text-white",
  yellow:
    "bg-[oklch(0.852_0.199_91.936)] dark:bg-[oklch(0.795_0.184_86.047)] hover:bg-[oklch(0.852_0.199_91.936)] dark:hover:bg-[oklch(0.795_0.184_86.047)] text-black",
};

const ROUNDNESS_CLASSES: Record<SettingValue<"ROUNDNESS">, string> = {
  none: "rounded-none",
  sm: "rounded-[0.3125rem]",
  md: "rounded-[0.625rem]",
  lg: "rounded-[1.25rem]",
};

const TEXT_SCALES = Object.keys(SETTINGS.TEXT_SCALE.options) as SettingValue<"TEXT_SCALE">[];

export function ThemeControl() {
  return <ThemeToggle className="grid grid-cols-3" />;
}

function ColorSwatches({ settingKey }: { settingKey: "COLOR_THEME" | "UI_TINT" }) {
  const [value, setValue] = useAtom(appearanceAtoms[settingKey]);
  const options = SETTINGS[settingKey].options;
  const isTint = settingKey === "UI_TINT";

  return (
    <div
      role="radiogroup"
      aria-label={SETTINGS[settingKey].label}
      className="grid grid-cols-9 gap-1"
    >
      {Object.entries(options).map(([option, label]) => {
        const selected = option === value;
        const isNone = isTint && option === "default";

        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={isNone ? "None" : label}
            title={isNone ? "None" : label}
            onClick={() => setValue(option as typeof value)}
            className={cn(
              "flex aspect-square items-center justify-center rounded-md outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50",
              isNone
                ? cn("border", selected ? "bg-muted text-foreground" : "text-muted-foreground")
                : COLOR_CLASSES[option as SettingValue<"COLOR_THEME">],
            )}
          >
            {selected ? <IconCheck className="size-4" /> : isNone && <IconBan className="size-4" />}
          </button>
        );
      })}
    </div>
  );
}

export function ColorThemeControl() {
  return <ColorSwatches settingKey="COLOR_THEME" />;
}

export function TintControl() {
  return <ColorSwatches settingKey="UI_TINT" />;
}

export function TintStrengthControl() {
  const [strength, setStrength] = useAtom(appearanceAtoms.UI_TINT_STRENGTH);
  const { min, max, step } = SETTINGS.UI_TINT_STRENGTH;

  return (
    <Slider
      value={[strength]}
      onValueChange={([next]) => setStrength(next)}
      min={min}
      max={max}
      step={step}
      aria-label="Tint strength"
    />
  );
}

export function TextScaleControl() {
  const [textScale, setTextScale] = useAtom(appearanceAtoms.TEXT_SCALE);
  const index = Math.max(0, TEXT_SCALES.indexOf(textScale));

  return (
    <div className="flex items-center gap-3">
      <IconTextSize className="text-muted-foreground size-3.5 shrink-0" />
      <Slider
        value={[index]}
        onValueChange={([next]) => setTextScale(TEXT_SCALES[next] ?? "md")}
        min={0}
        max={TEXT_SCALES.length - 1}
        step={1}
        aria-label="Text scale"
        aria-valuetext={SETTINGS.TEXT_SCALE.options[TEXT_SCALES[index] ?? "md"]}
      />
      <IconTextSize className="text-muted-foreground size-5 shrink-0" />
    </div>
  );
}

export function FontControl() {
  const [font, setFont] = useAtom(appearanceAtoms.FONT);
  const [customFonts, setCustomFonts] = useAtom(customFontsAtom);
  const activeCustomFont = useAtomValue(activeCustomFontAtom);
  const setActiveCustomFontId = useSetAtom(appearanceAtoms.CUSTOM_FONT_ID);
  const removeCustomFont = useSetAtom(removeCustomFontAtom);
  const [pendingRemoveId, setPendingRemoveId] = useState<string | null>(null);

  const resolvedFont = resolveFontSetting(font);
  const fonts = Array.isArray(customFonts) ? customFonts : [];

  const selectFont = (value: string) => {
    const isBuiltIn = Object.hasOwn(FONT_CLASSES, value);
    setActiveCustomFontId(isBuiltIn ? null : value);
    setFont(isBuiltIn ? (value as typeof font) : "default");
  };

  const handleUpload = async () => {
    try {
      const { fonts: added, failed } = await importCustomFonts();
      if (added.length > 0) {
        setCustomFonts([...fonts, ...added]);
        selectFont(added[0].id);
      }
      if (failed.length > 0) {
        toast.error("Couldn't add font", { description: `Not a valid font: ${failed.join(", ")}` });
      }
    } catch (error) {
      toast.error("Couldn't add font", { description: String(error) });
    }
  };

  const removeFont = (customFont: CustomFont) => {
    void deleteCustomFontFile(customFont);
    removeCustomFont(customFont.id);
  };

  return (
    <DropdownMenu onOpenChange={() => setPendingRemoveId(null)}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" aria-label="Select font" className="w-full justify-between">
          <span className="truncate">
            {activeCustomFont?.name ?? SETTINGS.FONT.options[resolvedFont]}
          </span>
          <IconChevronDown data-icon="inline-end" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-(--radix-dropdown-menu-trigger-width)">
        <DropdownMenuRadioGroup
          value={activeCustomFont?.id ?? resolvedFont}
          onValueChange={selectFont}
        >
          {Object.entries(FONT_CLASSES).map(([option, className]) => (
            <DropdownMenuRadioItem key={option} value={option} className={className}>
              {SETTINGS.FONT.options[option as typeof font]}
            </DropdownMenuRadioItem>
          ))}
          {fonts.length > 0 && <DropdownMenuSeparator />}
          {fonts.map((customFont) => (
            <div key={customFont.id} className="flex items-center gap-1">
              <DropdownMenuRadioItem value={customFont.id} className="min-w-0 flex-1">
                <span className="truncate">{customFont.name}</span>
              </DropdownMenuRadioItem>
              {pendingRemoveId === customFont.id ? (
                <ButtonGroup>
                  <Button
                    size="icon-xs"
                    variant="destructive"
                    className="border-destructive/40"
                    aria-label={`Remove ${customFont.name}`}
                    onClick={() => removeFont(customFont)}
                  >
                    <IconCheck />
                  </Button>
                  <Button
                    size="icon-xs"
                    variant="outline"
                    aria-label="Cancel"
                    onClick={() => setPendingRemoveId(null)}
                  >
                    <IconX />
                  </Button>
                </ButtonGroup>
              ) : (
                <Button
                  size="icon-xs"
                  variant="destructive"
                  aria-label={`Remove ${customFont.name}`}
                  onClick={() => setPendingRemoveId(customFont.id)}
                >
                  <IconTrash />
                </Button>
              )}
            </div>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void handleUpload()}>
          <IconUpload />
          Upload fonts…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function RoundnessControl() {
  const [roundness, setRoundness] = useAtom(appearanceAtoms.ROUNDNESS);

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      value={roundness}
      onValueChange={(value) => {
        if (value) setRoundness(value as typeof roundness);
      }}
      aria-label="Select roundness"
      className="grid w-full grid-cols-4"
      size="lg"
    >
      {Object.entries(SETTINGS.ROUNDNESS.options).map(([value, label]) => (
        <ToggleGroupItem key={value} value={value} aria-label={label} title={label} size="lg">
          <div className={cn("bg-primary size-6", ROUNDNESS_CLASSES[value as typeof roundness])} />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

function AppearancePreview() {
  const chatBackground = useAtomValue(appearanceAtoms.CHAT_BACKGROUND);
  const thumbnailUrl = getChatBackgroundThumbnailUrl(chatBackground);

  return (
    <div
      aria-hidden="true"
      className="bg-background relative flex aspect-video w-full shrink-0 overflow-hidden rounded-lg border bg-cover bg-center sm:w-44"
      style={thumbnailUrl ? { backgroundImage: cssImageUrl(thumbnailUrl) } : undefined}
    >
      <div className="bg-sidebar flex w-1/4 flex-col gap-1.5 border-r p-2">
        <div className="bg-primary h-2 rounded-sm" />
        <div className="bg-muted-foreground/30 h-1.5 rounded-sm" />
        <div className="bg-muted-foreground/30 h-1.5 w-3/4 rounded-sm" />
        <div className="bg-muted-foreground/30 h-1.5 rounded-sm" />
      </div>
      <div className="flex flex-1 flex-col justify-end gap-2 p-3">
        <div className="bg-muted ml-auto h-3 w-1/2 rounded-md" />
        <div className="bg-background/90 flex h-6 items-center justify-end rounded-md border px-1">
          <div className="bg-primary size-4 rounded-sm" />
        </div>
      </div>
    </div>
  );
}

export function CustomizeAppearance() {
  const navigate = useNavigate();
  const startCustomizer = useSetAtom(startAppearanceCustomizerAtom);

  const handleCustomize = () => {
    startCustomizer("/settings#section-appearance");
    void navigate("/chat");
  };

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <AppearancePreview />
      <div className="flex flex-1 flex-col items-start gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">Customize how AgentOne looks</p>
          <p className="text-muted-foreground text-sm">
            Try out colors, fonts, background images, and more on a live preview before you save
            them.
          </p>
        </div>
        <Button onClick={handleCustomize}>Customize</Button>
      </div>
    </div>
  );
}
