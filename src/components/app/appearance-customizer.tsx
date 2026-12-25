import { IconPalette, IconRestore } from "@tabler/icons-react";
import { useAtomValue, useSetAtom } from "jotai";
import { Dialog as DialogPrimitive } from "radix-ui";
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
import { Dialog, DialogHeader, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import {
  appearanceAtoms,
  finishAppearanceCustomizerAtom,
  isCustomizerMountedAtom,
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

function CustomizerPresence() {
  const setIsMounted = useSetAtom(isCustomizerMountedAtom);

  useEffect(() => {
    setIsMounted(true);
    return () => setIsMounted(false);
  }, [setIsMounted]);

  return null;
}

function CustomizerSidebar({ open }: { open: boolean }) {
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
    <Dialog open={open}>
      <DialogPortal>
        {open && (
          <div
            className="pointer-events-auto fixed inset-0 z-50 cursor-not-allowed"
            aria-hidden="true"
          />
        )}
        <DialogPrimitive.Content
          inert={!open}
          className="bg-background dark:bg-sidebar border-sidebar-border data-open:animate-in data-open:slide-in-from-right data-closed:animate-out data-closed:slide-out-to-right fixed inset-y-0 right-0 z-50 flex w-80 max-w-full flex-col border-l text-sm duration-200 outline-none"
          aria-describedby={undefined}
          onInteractOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={() => close(false)}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <CustomizerPresence />
          <DialogHeader className="px-4 py-3">
            <DialogTitle>Customize appearance</DialogTitle>
          </DialogHeader>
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
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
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

  return <CustomizerSidebar open={isCustomizing && isOnChat} />;
}

export function CustomizeAppearanceButton() {
  const isCustomizing = useAtomValue(isCustomizingAppearanceAtom);
  const isMounted = useAtomValue(isCustomizerMountedAtom);
  const startCustomizer = useSetAtom(startAppearanceCustomizerAtom);

  if (isCustomizing || isMounted) return null;

  return (
    <AdaptiveTooltip>
      <AdaptiveTooltipTrigger asChild>
        <Button
          variant="outline"
          size="icon-sm"
          className="animate-in fade-in-0 animation-duration-300"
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
