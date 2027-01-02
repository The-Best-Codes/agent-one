import { ScrollArea as ScrollAreaPrimitive } from "radix-ui";
import { useEffect } from "react";

// Radix re-adds its wheel listener on every resize; this keeps WebKit's wheel region from being torn down.
function WheelListenerRegionKeeper() {
  useEffect(() => {
    const keepWheelListenerRegion = () => {};
    document.addEventListener("wheel", keepWheelListenerRegion, { passive: false });
    return () => document.removeEventListener("wheel", keepWheelListenerRegion);
  }, []);

  return null;
}

export function ChatScrollbar() {
  return (
    <ScrollAreaPrimitive.Scrollbar
      orientation="vertical"
      className="z-90 flex w-1 touch-none select-none"
      style={{ top: "0.5rem", bottom: "0.5rem", right: "2px" }}
    >
      <WheelListenerRegionKeeper />
      <ScrollAreaPrimitive.Thumb className="bg-ring/75 hover:bg-ring relative flex-1 rounded-md" />
    </ScrollAreaPrimitive.Scrollbar>
  );
}
