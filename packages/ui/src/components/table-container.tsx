import type { HTMLAttributes } from "react";

import { cn } from "../lib/utils.js";

export interface TableContainerProps extends HTMLAttributes<HTMLDivElement> {
  caption?: string;
  /** Grow into the remaining height of a flex column and scroll the table inside the frame. */
  fill?: boolean;
}

function TableContainer({ caption, fill, className, children, ...props }: TableContainerProps) {
  return (
    <div
      className={cn(
        "w-full overflow-hidden rounded-lg border border-border bg-bg-surface",
        fill && "flex min-h-0 flex-1 flex-col",
        className,
      )}
      {...props}
    >
      {caption ? (
        <div className="border-b border-border px-4 py-3 text-sm font-medium text-muted-foreground">
          {caption}
        </div>
      ) : null}
      <div
        className={cn("w-full overflow-x-auto", fill && "min-h-0 flex-1 overflow-y-auto")}
        data-table-scroll={fill ? "" : undefined}
      >
        {children}
      </div>
    </div>
  );
}

export { TableContainer };
