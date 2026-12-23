import { open as openFile } from "@tauri-apps/plugin-dialog";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";

import { PluginError, type PluginPackage, preparePlugin } from "@/lib/extensions/plugins";
import { getLogger } from "@/lib/logger";

const logger = getLogger(import.meta.url);

export function usePluginInstaller() {
  const [pluginPackage, setPluginPackage] = useState<PluginPackage>();
  const busyRef = useRef(false);

  const choosePlugin = useCallback(async (directory: boolean) => {
    if (busyRef.current) return;
    busyRef.current = true;
    let toastId: string | number | undefined;
    try {
      const path = await openFile(
        directory
          ? { directory: true }
          : { filters: [{ name: "Plugin file", extensions: ["zip"] }] },
      );
      if (typeof path !== "string") return;
      toastId = toast.loading("Opening plugin...");
      setPluginPackage(await preparePlugin(path));
      toast.dismiss(toastId);
    } catch (error) {
      logger.warn("Failed to open plugin", error);
      toast.error(error instanceof PluginError ? error.message : "Couldn't open that plugin.", {
        id: toastId,
        description: error instanceof PluginError ? undefined : String(error),
      });
    } finally {
      busyRef.current = false;
    }
  }, []);

  const closePlugin = useCallback(() => setPluginPackage(undefined), []);

  return { pluginPackage, choosePlugin, closePlugin };
}
