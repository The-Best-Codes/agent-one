import * as React from "react";

import { cn } from "@/lib/utils";

const sizes = {
  sm: { box: 12, bars: 8, h: 1.5, ms: 1000 },
  md: { box: 16, bars: 10, h: 1.5, ms: 1000 },
  lg: { box: 20, bars: 12, h: 2, ms: 1200 },
  xl: { box: 24, bars: 12, h: 2.5, ms: 1200 },
  "2xl": { box: 32, bars: 15, h: 2.5, ms: 1200 },
  "3xl": { box: 40, bars: 15, h: 3, ms: 1200 },
  "4xl": { box: 56, bars: 18, h: 3.5, ms: 1300 },
} as const;

type SpinnerProps = React.ComponentProps<"span"> & {
  size?: keyof typeof sizes;
};

function Spinner({ size = "md", className, style, ...props }: SpinnerProps) {
  const { box, bars, h, ms } = sizes[size];

  return (
    <span
      role="status"
      aria-label="Loading"
      data-slot="spinner"
      className={cn("relative inline-block aspect-square shrink-0", className)}
      style={{
        width: box,
        height: box,
        transform: "rotate(var(--spinner-angle))",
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
            width: box / 4,
            height: h,
            translate: "-50% -50%",
            transform: `rotate(${(i * 360) / bars}deg) translateX(146%)`,
            opacity: 1 - (0.85 * (bars - 1 - i)) / bars,
          }}
        />
      ))}
    </span>
  );
}

export { Spinner };
export type { SpinnerProps };
