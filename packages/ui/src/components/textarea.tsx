"use client";

import * as React from "react";

import { cn } from "../lib/utils.js";
import { useDensity } from "./density.js";

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    const density = useDensity();
    return (
      <textarea
        className={cn(
          "flex min-h-24 w-full rounded-md border border-input bg-bg-surface px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-[1.5px] focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-focus-gap disabled:cursor-not-allowed disabled:bg-bg-disabled disabled:text-text-disabled",
          density === "compact" ? "min-h-20 rounded-sm px-2 py-1.5 text-sm" : undefined,
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";

export { Textarea };
