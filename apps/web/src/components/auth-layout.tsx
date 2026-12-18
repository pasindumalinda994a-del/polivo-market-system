import type { ReactNode } from "react";
import Link from "next/link";

import { BrandMark } from "@polivo/ui";

type AuthLayoutProps = {
  title: string;
  description: string;
  children: ReactNode;
};

/**
 * Compact Polivo-themed shell for Clerk authentication pages.
 * Form-first on small screens; restrained brand panel on wider screens.
 */
export function AuthLayout({ title, description, children }: AuthLayoutProps) {
  return (
    <main className="min-h-screen bg-bg-base text-foreground">
      <div className="mx-auto grid min-h-screen max-w-6xl lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <aside className="hidden flex-col justify-between bg-bg-navigation px-10 py-12 text-primary-foreground lg:flex">
          <Link href="/" className="w-fit rounded-md bg-bg-surface px-3 py-2">
            <BrandMark />
          </Link>
          <div className="space-y-5">
            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
            <p className="max-w-sm text-sm leading-6 text-primary-foreground/80">{description}</p>
            <ul className="max-w-sm space-y-2 text-sm leading-6 text-primary-foreground/75">
              <li>Web sign-in opens the stall dashboard and reports.</li>
              <li>Desktop staff accounts stay on the stall host.</li>
              <li>Local billing continues when the internet is down.</li>
            </ul>
          </div>
          <p className="text-xs text-primary-foreground/60">Polivo Market System</p>
        </aside>

        <section className="flex flex-col justify-center px-6 py-10 sm:px-10">
          <div className="mb-8 space-y-3 lg:hidden">
            <Link href="/" className="inline-flex rounded-md">
              <BrandMark />
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
          <div className="mx-auto w-full max-w-md rounded-xl border border-border bg-bg-surface p-4 shadow-sm sm:p-6">
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
