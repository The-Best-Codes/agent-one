import {
  IconAdjustmentsHorizontal,
  IconCheck,
  IconPhotoOff,
  IconPhotoPlus,
  IconRestore,
  IconX,
} from "@tabler/icons-react";
import { appLocalDataDir, extname, join } from "@tauri-apps/api/path";
import { open } from "@tauri-apps/plugin-dialog";
import { BaseDirectory, mkdir, readFile, remove, writeFile } from "@tauri-apps/plugin-fs";
import { useAtom, useSetAtom } from "jotai";
import { type ComponentProps, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import {
  chatBackgroundPresets,
  cssImageUrl,
  resolveChatBackgroundAssetUrl,
} from "@/lib/chat-backgrounds";
import { formatPercent } from "@/lib/intl";
import { appearanceAtoms, updateChatBackgroundLibraryAtom } from "@/lib/jotai/appearance-atoms";
import { getLogger } from "@/lib/logger";
import { DEFAULT_SETTINGS } from "@/lib/settings/definitions";
import type { ChatBackgroundPresetOption, ChatBackgroundSettings } from "@/lib/settings/types";

const logger = getLogger(import.meta.url);

const CUSTOM_BACKGROUND_DIR = "chat-backgrounds";
const CUSTOM_BACKGROUND_IMAGE_DIR = `${CUSTOM_BACKGROUND_DIR}/images`;
const CUSTOM_BACKGROUND_THUMBNAIL_DIR = `${CUSTOM_BACKGROUND_DIR}/thumbnails`;
const chatBackgroundDefaults = DEFAULT_SETTINGS.CHAT_BACKGROUND;
const EFFECT_KEYS = ["tint", "blur", "dim", "x", "y", "zoom", "backgroundShade"] as const;

type PendingCustomBackground = {
  url: string;
};

function createCustomBackgroundId() {
  return `${Date.now()}-${crypto.randomUUID()}`;
}

function sanitizeExtension(extension: string) {
  const trimmed = extension.trim().toLowerCase();
  return trimmed && /^[a-z0-9]+$/.test(trimmed) ? trimmed : "jpg";
}

async function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }

        reject(new Error("Failed to generate image blob."));
      },
      type,
      quality,
    );
  });
}

async function writeManagedFile(path: string, data: Uint8Array) {
  await writeFile(path, data, { baseDir: BaseDirectory.AppLocalData });
}

async function ensureCustomBackgroundDirs() {
  await mkdir(CUSTOM_BACKGROUND_IMAGE_DIR, {
    baseDir: BaseDirectory.AppLocalData,
    recursive: true,
  });
  await mkdir(CUSTOM_BACKGROUND_THUMBNAIL_DIR, {
    baseDir: BaseDirectory.AppLocalData,
    recursive: true,
  });
}

async function createThumbnailFile(sourceUrl: string, destinationPath: string) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = sourceUrl;

  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 180;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Failed to create thumbnail canvas context.");
  }

  const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);

  const thumbnailBlob = await canvasToBlob(canvas, "image/jpeg", 0.72);
  const thumbnailBytes = new Uint8Array(await thumbnailBlob.arrayBuffer());

  await writeManagedFile(destinationPath, thumbnailBytes);
}

function useChatBackground() {
  const [chatBackground, setChatBackground] = useAtom(appearanceAtoms.CHAT_BACKGROUND);

  const updateChatBackground = (updates: Partial<ChatBackgroundSettings>) => {
    setChatBackground((prev) => ({ ...chatBackgroundDefaults, ...prev, ...updates }));
  };

  return { chatBackground, updateChatBackground };
}

export function ChatBackgroundPicker() {
  const { chatBackground, updateChatBackground } = useChatBackground();
  const updateLibrary = useSetAtom(updateChatBackgroundLibraryAtom);
  const [pendingCustomBackgrounds, setPendingCustomBackgrounds] = useState<
    PendingCustomBackground[]
  >([]);
  const [removingCustomUrl, setRemovingCustomUrl] = useState<string | null>(null);
  const addingCustomBackgroundRef = useRef(false);
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const removeManagedBackgroundFile = async (url: string) => {
    const thumbnailUrl = chatBackground.customThumbnails?.[url];

    await Promise.all([
      remove(url).catch((error) => logger.warn(`Failed to remove chat background ${url}`, error)),
      thumbnailUrl
        ? remove(thumbnailUrl).catch((error) =>
            logger.warn(`Failed to remove chat background thumbnail ${thumbnailUrl}`, error),
          )
        : Promise.resolve(undefined),
    ]);
  };

  const removeCustomBackground = (url: string) => {
    void removeManagedBackgroundFile(url);
    updateLibrary((prev) => {
      const customUrls = (prev.customUrls ?? []).filter((customUrl) => customUrl !== url);
      const customThumbnails = { ...prev.customThumbnails };
      delete customThumbnails[url];
      const isRemovingActive = prev.preset === "custom" && prev.customUrl === url;

      return {
        ...chatBackgroundDefaults,
        ...prev,
        customUrls,
        customThumbnails,
        customUrl: isRemovingActive ? "" : prev.customUrl,
        preset: isRemovingActive ? "none" : prev.preset,
      };
    });
    setPendingCustomBackgrounds((prev) => prev.filter((background) => background.url !== url));
  };

  const handleAddCustomBackground = async () => {
    if (addingCustomBackgroundRef.current) return;

    addingCustomBackgroundRef.current = true;

    try {
      const selectedPath = await open({
        multiple: false,
        directory: false,
        filters: [
          {
            name: "Image",
            extensions: ["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif"],
          },
        ],
      });

      if (typeof selectedPath !== "string") {
        return;
      }

      await ensureCustomBackgroundDirs();

      const extension = sanitizeExtension((await extname(selectedPath)).replace(/^\./, ""));
      const id = createCustomBackgroundId();
      const imageRelativePath = `${CUSTOM_BACKGROUND_IMAGE_DIR}/${id}.${extension}`;
      const thumbnailRelativePath = `${CUSTOM_BACKGROUND_THUMBNAIL_DIR}/${id}.jpg`;

      const imageBytes = await readFile(selectedPath);
      await writeManagedFile(imageRelativePath, imageBytes);

      const appLocalDataPath = await appLocalDataDir();
      const imageAbsolutePath = await join(appLocalDataPath, imageRelativePath);
      const imageUrl = resolveChatBackgroundAssetUrl(imageAbsolutePath);

      setPendingCustomBackgrounds((prev) => [{ url: imageAbsolutePath }, ...prev]);

      updateLibrary((prev) => {
        const currentUrls = prev.customUrls ?? [];
        const customUrls = currentUrls.includes(imageAbsolutePath)
          ? currentUrls
          : [imageAbsolutePath, ...currentUrls];

        return { ...chatBackgroundDefaults, ...prev, customUrls };
      });
      if (mountedRef.current) {
        updateChatBackground({ preset: "custom", customUrl: imageAbsolutePath });
      }

      try {
        await createThumbnailFile(imageUrl, thumbnailRelativePath);
      } catch (error) {
        logger.warn("Failed to create chat background thumbnail", error);
        updateLibrary((prev) => ({
          ...chatBackgroundDefaults,
          ...prev,
          customThumbnails: {
            ...prev.customThumbnails,
            [imageAbsolutePath]: imageAbsolutePath,
          },
        }));
      } finally {
        setPendingCustomBackgrounds((prev) =>
          prev.filter((background) => background.url !== imageAbsolutePath),
        );
      }
    } finally {
      addingCustomBackgroundRef.current = false;
    }
  };

  return (
    <div className="grid grid-cols-3 gap-2">
      <Button
        type="button"
        variant="outline"
        className="flex aspect-video h-auto flex-col gap-0.5 p-1 text-xs"
        onClick={() => void handleAddCustomBackground()}
      >
        <IconPhotoPlus data-icon="inline-start" />
        Add Custom
      </Button>

      <Button
        type="button"
        variant="outline"
        className="relative flex aspect-video h-auto flex-col gap-0.5 overflow-hidden p-1 text-xs"
        onClick={() => updateChatBackground({ preset: "none" })}
      >
        <IconPhotoOff data-icon="inline-start" />
        None
        {chatBackground.preset === "none" && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-white">
            <IconCheck className="size-8" data-icon="inline-start" />
          </span>
        )}
      </Button>

      {(chatBackground.customUrls ?? []).map((url) => (
        <Button
          key={url}
          type="button"
          variant="outline"
          className="relative aspect-video h-auto overflow-hidden bg-cover bg-center p-0"
          style={{
            backgroundImage: cssImageUrl(
              resolveChatBackgroundAssetUrl(chatBackground.customThumbnails?.[url] ?? url),
            ),
          }}
          onClick={() => updateChatBackground({ preset: "custom", customUrl: url })}
          title="Custom background"
        >
          <Popover
            open={removingCustomUrl === url}
            onOpenChange={(open) => setRemovingCustomUrl(open ? url : null)}
          >
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="bg-background/80 hover:bg-background absolute top-1 left-1"
                aria-label="Remove custom background"
                onMouseDown={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}
              >
                <IconX data-icon="inline-start" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end">
              <PopoverHeader>
                <PopoverTitle>Delete this background?</PopoverTitle>
                <PopoverDescription>This removes it from your custom list.</PopoverDescription>
              </PopoverHeader>
              <div className="flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(event) => {
                    event.stopPropagation();
                    setRemovingCustomUrl(null);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={(event) => {
                    event.stopPropagation();
                    removeCustomBackground(url);
                    setRemovingCustomUrl(null);
                  }}
                >
                  Delete
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          {pendingCustomBackgrounds.some((background) => background.url === url) ? (
            <span className="absolute inset-0">
              <Skeleton className="h-full w-full rounded-[inherit]" />
            </span>
          ) : null}
          {chatBackground.preset === "custom" && chatBackground.customUrl === url && (
            <SelectedImageOverlay />
          )}
          <span className="absolute right-1.5 bottom-1.5 text-[0.625rem] leading-none font-medium text-white drop-shadow-sm">
            Custom
          </span>
        </Button>
      ))}

      {Object.entries(chatBackgroundPresets).map(([value, preset]) => (
        <Button
          key={value}
          type="button"
          variant="outline"
          className="relative aspect-video h-auto overflow-hidden bg-cover bg-center p-0"
          style={{ backgroundImage: cssImageUrl(preset.thumbnailUrl) }}
          onClick={() => updateChatBackground({ preset: value as ChatBackgroundPresetOption })}
          title={preset.label}
        >
          {chatBackground.preset === value && <SelectedImageOverlay />}
          <span className="absolute right-1.5 bottom-1.5 text-[0.625rem] leading-none font-medium text-white drop-shadow-sm">
            {preset.label}
          </span>
        </Button>
      ))}
    </div>
  );
}

const ChatBackgroundSlider = ({
  label,
  field,
  unit,
  ...props
}: {
  label: string;
  field: (typeof EFFECT_KEYS)[number];
  unit: "percent" | "px";
} & Omit<
  ComponentProps<typeof Slider>,
  "defaultValue" | "value" | "onValueChange" | "onValueCommit"
>) => {
  const { chatBackground, updateChatBackground } = useChatBackground();
  const value = chatBackground[field] ?? chatBackgroundDefaults[field];

  return (
    <div className="flex flex-col gap-1.5">
      <Label className="text-xs tabular-nums">
        {label}: {unit === "percent" ? formatPercent(value / 100) : `${value}px`}
      </Label>
      <Slider
        value={[value]}
        onValueChange={([next]) => updateChatBackground({ [field]: next })}
        aria-label={`Background ${label.toLowerCase()}`}
        {...props}
      />
    </div>
  );
};

function ChatBackgroundAdjustments() {
  const { chatBackground, updateChatBackground } = useChatBackground();
  const isEffectsDefault = EFFECT_KEYS.every(
    (key) => (chatBackground[key] ?? chatBackgroundDefaults[key]) === chatBackgroundDefaults[key],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <PopoverHeader>
          <PopoverTitle>Adjust image</PopoverTitle>
          <PopoverDescription className="text-xs">
            Applies to every background image.
          </PopoverDescription>
        </PopoverHeader>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() =>
            updateChatBackground(
              Object.fromEntries(EFFECT_KEYS.map((key) => [key, chatBackgroundDefaults[key]])),
            )
          }
          disabled={isEffectsDefault}
          aria-label="Reset adjustments"
          title="Reset adjustments"
        >
          <IconRestore />
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        <ChatBackgroundSlider
          label="Opacity"
          field="tint"
          unit="percent"
          min={0}
          max={70}
          step={5}
        />
        <ChatBackgroundSlider label="Blur" field="blur" unit="px" min={0} max={20} step={1} />
        <ChatBackgroundSlider label="Dim" field="dim" unit="percent" min={0} max={70} step={5} />
        <ChatBackgroundSlider
          label="Zoom"
          field="zoom"
          unit="percent"
          min={100}
          max={200}
          step={5}
        />
        <ChatBackgroundSlider label="X" field="x" unit="percent" min={0} max={100} step={1} />
        <ChatBackgroundSlider label="Y" field="y" unit="percent" min={0} max={100} step={1} />
        <ChatBackgroundSlider
          label="Chat shade"
          field="backgroundShade"
          unit="percent"
          min={0}
          max={100}
          step={5}
        />
      </div>
    </div>
  );
}

function SelectedImageOverlay() {
  return (
    <>
      <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-white">
        <IconCheck className="size-6" data-icon="inline-start" />
      </span>
      <Popover modal>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            className="bg-background/80 hover:bg-background absolute top-1 right-1"
            aria-label="Adjust image"
            title="Adjust image"
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <IconAdjustmentsHorizontal />
          </Button>
        </PopoverTrigger>
        <PopoverContent side="top" className="w-64">
          <div onClick={(event) => event.stopPropagation()}>
            <ChatBackgroundAdjustments />
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}
