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
    <div className="grid h-full min-h-0 overflow-hidden rounded-xl border border-border bg-bg-surface lg:grid-cols-[minmax(18rem,24rem)_1fr]">
      <aside
        aria-label="Polivo"
        className="relative flex flex-col gap-6 overflow-hidden bg-bg-navigation p-5 text-text-inverse lg:gap-8 lg:border-r lg:border-white/10 lg:p-8"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_0%_0%,rgba(255,255,255,0.12),transparent_55%)]"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4 lg:flex-col lg:items-start lg:gap-5">
          <BrandMark />
          <p className="text-lg font-semibold tracking-tight text-text-inverse lg:text-2xl">
            Polivo Market System
          </p>
        </div>
        {aside ? <div className="relative flex min-h-0 flex-1 flex-col gap-6">{aside}</div> : null}
      </aside>
      <div className="flex min-h-0 flex-col overflow-y-auto bg-bg-base bg-[radial-gradient(80%_60%_at_100%_0%,rgba(15,23,42,0.04),transparent_55%)] p-5 lg:p-10">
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
    <div className="animate-in fade-in-0 slide-in-from-bottom-2 rounded-xl border border-border bg-bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.06)] duration-300">
      <div className="space-y-5 p-6 sm:space-y-6 sm:p-7">{children}</div>
      {footer ? (
        <div className="border-t border-border bg-bg-base/60 px-6 py-3.5 sm:px-7">{footer}</div>
      ) : null}
    </div>
  );
}
