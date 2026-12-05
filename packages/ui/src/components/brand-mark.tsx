import type { HTMLAttributes } from "react";

import { cn } from "../lib/utils.js";

const BRAND_MARK_SRC = "/brand/polivo-mark.png";

export interface BrandMarkProps extends HTMLAttributes<HTMLDivElement> {
  compact?: boolean;
  /** Symbol only — no wordmark and no white plate (desktop nav). */
  markOnly?: boolean;
}

function BrandMark({
  compact = false,
  markOnly = false,
  className,
  ...props
}: BrandMarkProps) {
  return (
    <div
      aria-label="Polivo"
      className={cn(
        "flex items-center",
        markOnly ? "gap-0 p-0" : "gap-2 rounded-md bg-bg-surface px-3 py-2 text-text-primary",
        className,
      )}
      {...props}
    >
      <img
        src={BRAND_MARK_SRC}
        alt=""
        width={compact || markOnly ? 28 : 32}
        height={compact || markOnly ? 28 : 32}
        className={cn("shrink-0 rounded-sm", compact || markOnly ? "h-7 w-7" : "h-8 w-8")}
        decoding="async"
      />
      {markOnly ? null : (
        <span
          className={cn(
            "font-semibold tracking-tight text-text-primary",
            compact ? "text-base" : "text-xl",
          )}
        >
          Polivo
        </span>
      )}
    </div>
  );
}

export { BrandMark };
