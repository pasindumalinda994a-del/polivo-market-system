"use client";

import * as React from "react";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "../lib/utils.js";
import { useDensity } from "./density.js";

const labelVariants = cva(
  "text-sm font-medium leading-5 text-foreground peer-disabled:cursor-not-allowed peer-disabled:text-text-disabled",
);

const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root> & VariantProps<typeof labelVariants>
>(({ className, ...props }, ref) => {
  const density = useDensity();
  return (
    <LabelPrimitive.Root
      ref={ref}
      className={cn(
        labelVariants(),
        density === "compact" ? "text-[0.8125rem] text-muted-foreground" : undefined,
        className,
      )}
      {...props}
    />
  );
});
Label.displayName = LabelPrimitive.Root.displayName;

export { Label };
