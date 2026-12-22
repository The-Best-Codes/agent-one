import { IconPalette, IconRestore } from "@tabler/icons-react";
import { useAtomValue, useSetAtom } from "jotai";
import { type ReactNode, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";

import {
  ColorThemeControl,
  FontControl,
  RoundnessControl,
  TextScaleControl,
  ThemeControl,
  TintControl,
  TintStrengthControl,
} from "@/components/settings/appearance";
import { ChatBackgroundPicker } from "@/components/settings/chat-background";
import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import {
  appearanceAtoms,
  finishAppearanceCustomizerAtom,
  isCustomizingAppearanceAtom,
  isAppearanceDefaultAtom,
  resetAllAppearanceAtom,
  resetAppearanceAtom,
  startAppearanceCustomizerAtom,
  type AppearanceKey,
} from "@/lib/jotai/appearance-atoms";
import { SETTINGS } from "@/lib/settings/definitions";

const SECTION_KEYS = {
  theme: ["THEME"],
  primaryColor: ["COLOR_THEME"],
  tint: ["UI_TINT", "UI_TINT_STRENGTH"],
  font: ["FONT", "CUSTOM_FONT_ID"],
  textSize: ["TEXT_SCALE"],
  roundness: ["ROUNDNESS"],
  background: ["CHAT_BACKGROUND"],
} satisfies Record<string, AppearanceKey[]>;

type SectionId = keyof typeof SECTION_KEYS;

const sectionDefaultAtoms = Object.fromEntries(
  Object.entries(SECTION_KEYS).map(([id, keys]) => [id, isAppearanceDefaultAtom(keys)]),
) as Record<SectionId, ReturnType<typeof isAppearanceDefaultAtom>>;

function CustomizerSection({
  id,
  title,
  value,
  children,
}: {
  id: SectionId;
  title: string;
  value?: string;
  children: ReactNode;
}) {
  const isDefault = useAtomValue(sectionDefaultAtoms[id]);
  const reset = useSetAtom(resetAppearanceAtom);

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-medium">{title}</h3>
        <div className="flex items-center gap-1">
          {value && <span className="text-muted-foreground text-xs">{value}</span>}
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => reset(SECTION_KEYS[id])}
            disabled={isDefault}
            aria-label={`Reset ${title.toLowerCase()} to default`}
          >
            <IconRestore />
          </Button>
        </div>
      </div>
      {children}
    </section>
  );
}

function TintSection() {
  const tint = useAtomValue(appearanceAtoms.UI_TINT);
  const strength = useAtomValue(appearanceAtoms.UI_TINT_STRENGTH);
  const hasTint = tint !== "default";

  return (
    <CustomizerSection
      id="tint"
      title="Tint"
      value={hasTint ? `${SETTINGS.UI_TINT.options[tint]}, ${strength}/10` : "None"}
    >
      <TintControl />
      {hasTint && <TintStrengthControl />}
    </CustomizerSection>
  );
}

function CustomizerPanel() {
  const navigate = useNavigate();
  const finish = useSetAtom(finishAppearanceCustomizerAtom);
  const resetAll = useSetAtom(resetAllAppearanceAtom);
  const colorTheme = useAtomValue(appearanceAtoms.COLOR_THEME);
  const roundness = useAtomValue(appearanceAtoms.ROUNDNESS);
  const textScale = useAtomValue(appearanceAtoms.TEXT_SCALE);

  const close = (save: boolean) => {
    const returnTo = finish(save);
    if (returnTo) void navigate(returnTo, { replace: true });
  };

  return (
    <>
      <div
        className="pointer-events-auto fixed inset-0 z-50 cursor-not-allowed"
        aria-hidden="true"
      />
      <Popover open modal>
        <PopoverAnchor asChild>
          <div className="pointer-events-none fixed top-2 right-2 size-7" />
        </PopoverAnchor>
        <PopoverContent
          side="bottom"
          align="end"
          sideOffset={6}
          collisionPadding={8}
          className="h-128 max-h-(--radix-popover-content-available-height) w-80 gap-0 p-0"
          aria-label="Customize appearance"
          onInteractOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={() => close(false)}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <PopoverHeader className="px-4 py-3">
            <PopoverTitle>Customize appearance</PopoverTitle>
          </PopoverHeader>
          <Separator />
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
            <CustomizerSection id="theme" title="Theme">
              <ThemeControl />
            </CustomizerSection>
            <CustomizerSection
              id="primaryColor"
              title="Primary color"
              value={SETTINGS.COLOR_THEME.options[colorTheme]}
            >
              <ColorThemeControl />
            </CustomizerSection>
            <TintSection />
            <CustomizerSection id="font" title="Font">
              <FontControl />
            </CustomizerSection>
            <CustomizerSection
              id="textSize"
              title="Text size"
              value={SETTINGS.TEXT_SCALE.options[textScale]}
            >
              <TextScaleControl />
            </CustomizerSection>
            <CustomizerSection
              id="roundness"
              title="Roundness"
              value={SETTINGS.ROUNDNESS.options[roundness]}
            >
              <RoundnessControl />
            </CustomizerSection>
            <CustomizerSection id="background" title="Background image">
              <ChatBackgroundPicker />
            </CustomizerSection>
          </div>
          <Separator />
          <div className="flex items-center justify-between gap-2 p-3">
            <Button variant="destructive" size="sm" onClick={resetAll}>
              Reset all
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => close(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={() => close(true)}>
                Done
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}

export function AppearanceCustomizer() {
  const isCustomizing = useAtomValue(isCustomizingAppearanceAtom);
  const finish = useSetAtom(finishAppearanceCustomizerAtom);
  const isOnChat = useLocation().pathname.startsWith("/chat");
  const wasOnChatRef = useRef(isOnChat);

  useEffect(() => {
    if (wasOnChatRef.current && !isOnChat && isCustomizing) finish(false);
    wasOnChatRef.current = isOnChat;
  }, [isOnChat, isCustomizing, finish]);

  return isCustomizing && isOnChat ? <CustomizerPanel /> : null;
}

export function CustomizeAppearanceButton() {
  const startCustomizer = useSetAtom(startAppearanceCustomizerAtom);

  return (
    <AdaptiveTooltip>
      <AdaptiveTooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Customize appearance"
          onClick={() => startCustomizer()}
        >
          <IconPalette />
        </Button>
      </AdaptiveTooltipTrigger>
      <AdaptiveTooltipContent side="left">Customize appearance</AdaptiveTooltipContent>
    </AdaptiveTooltip>
  );
}
