import { ScrollArea as ScrollAreaPrimitive } from "radix-ui";

export function ChatScrollbar() {
  return (
    <ScrollAreaPrimitive.Scrollbar
      orientation="vertical"
      className="z-90 flex w-1 touch-none select-none"
      style={{ top: "0.5rem", bottom: "0.5rem", right: "2px" }}
    >
      <ScrollAreaPrimitive.Thumb className="bg-ring/75 hover:bg-ring relative flex-1 rounded-md" />
    </ScrollAreaPrimitive.Scrollbar>
  );
}
