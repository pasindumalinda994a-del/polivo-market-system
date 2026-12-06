import * as React from "react";

import { cn } from "../lib/utils.js";

export interface ScrollPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Draw the bordered surface frame; off for columns that only need to scroll. */
  framed?: boolean;
}

/** A flex child that takes the remaining height and scrolls its own content. */
const ScrollPanel = React.forwardRef<HTMLDivElement, ScrollPanelProps>(
  ({ framed = true, className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "min-h-0 flex-1 overflow-y-auto",
        framed && "rounded-lg border border-border bg-bg-surface",
        className,
      )}
      {...props}
    />
  ),
);
ScrollPanel.displayName = "ScrollPanel";

export { ScrollPanel };
