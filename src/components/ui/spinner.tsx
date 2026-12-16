import * as React from "react";

import { cn } from "@/lib/utils";

const sizes = {
  sm: { box: 12, bars: 8, w: 3, h: 1.5, ms: 1000 },
  md: { box: 16, bars: 10, w: 4, h: 1.5, ms: 1000 },
  lg: { box: 20, bars: 12, w: 5, h: 2, ms: 1200 },
  xl: { box: 24, bars: 12, w: 6, h: 2.5, ms: 1200 },
  "2xl": { box: 32, bars: 15, w: 8, h: 2.5, ms: 1200 },
  "3xl": { box: 40, bars: 15, w: 10, h: 3, ms: 1200 },
  "4xl": { box: 56, bars: 18, w: 14, h: 3.5, ms: 1300 },
} as const;

type SpinnerProps = React.ComponentProps<"span"> & {
  size?: keyof typeof sizes;
};

function Spinner({ size = "md", className, style, ...props }: SpinnerProps) {
  const { box, bars, w, h, ms } = sizes[size];

  return (
    <span
      role="status"
      aria-label="Loading"
      data-slot="spinner"
      className={cn(
        "relative inline-block aspect-square shrink-0 will-change-transform",
        className,
      )}
      style={{
        width: box,
        height: box,
        animation: `spinner-spin ${ms}ms steps(${bars}) infinite`,
        ...style,
      }}
      {...props}
    >
      {Array.from({ length: bars }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className="absolute top-1/2 left-1/2 rounded-full bg-current"
          style={{
            width: w,
            height: h,
            translate: "-50% -50%",
            transform: `rotate(${(i * 360) / bars}deg) translateX(146%)`,
            opacity: 1 - (0.85 * (bars - 1 - i)) / bars,
          }}
        />
      ))}
      <span className="sr-only">Loading...</span>
    </span>
  );
}

export { Spinner };
export type { SpinnerProps };
