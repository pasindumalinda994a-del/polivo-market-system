"use client";

import * as React from "react";

import { cn } from "../lib/utils.js";
import { useDensity } from "./density.js";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  /** Inside compact density, keeps fast-entry fields (weights, prices, amounts) a step larger. */
  fieldSize?: "entry";
};

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, fieldSize, ...props }, ref) => {
    const density = useDensity();
    const densityClass =
      density === "compact"
        ? fieldSize === "entry"
          ? "h-9 px-2.5 py-1.5 text-base"
          : "h-8 rounded-sm px-2 py-1 text-sm"
        : undefined;
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded-md border border-input bg-bg-surface px-3 py-2 text-lg font-medium text-foreground shadow-none transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-[1.5px] focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-focus-gap disabled:cursor-not-allowed disabled:bg-bg-disabled disabled:text-text-disabled",
          densityClass,
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
