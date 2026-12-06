import type { ReactNode } from "react";
import { BrandMark } from "@polivo/ui";

export type PreAuthLayoutProps = {
  /** Brand panel content under the logo (stall identity, setup steps, host). */
  aside?: ReactNode;
  children: ReactNode;
};

/**
 * Split layout shared by the Setup and Sign-in screens: navy brand panel on the left, one
 * white task card on the right. Stacks into a slim brand header on narrow windows.
 */
export function PreAuthLayout({ aside, children }: PreAuthLayoutProps) {
  return (
    <div className="grid h-full min-h-0 overflow-hidden rounded-lg border border-border bg-bg-surface lg:grid-cols-[minmax(18rem,26rem)_1fr]">
      <aside
        aria-label="Polivo"
        className="flex flex-col gap-6 bg-bg-navigation p-4 text-text-inverse lg:gap-8 lg:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 lg:flex-col lg:items-start">
          <BrandMark />
          <p className="text-sm font-medium text-text-inverse/80 lg:text-base">
            Polivo Market System
          </p>
        </div>
        {aside ? <div className="flex min-h-0 flex-1 flex-col gap-6">{aside}</div> : null}
      </aside>
      <div className="flex min-h-0 flex-col overflow-y-auto bg-bg-base p-4 lg:p-8">
        <div className="m-auto w-full max-w-lg">{children}</div>
      </div>
    </div>
  );
}

export type PreAuthCardProps = {
  children: ReactNode;
  footer?: ReactNode;
};

export function PreAuthCard({ children, footer }: PreAuthCardProps) {
  return (
    <div className="rounded-lg border border-border bg-bg-surface shadow-sm">
      <div className="space-y-6 p-6">{children}</div>
      {footer ? <div className="border-t border-border px-6 py-4">{footer}</div> : null}
    </div>
  );
}
