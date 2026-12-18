import type { ReactNode } from "react";
import Link from "next/link";

import { BrandMark } from "@polivo/ui";

import { PublicSiteHeader } from "@/components/public-site-header";

type PublicSiteShellProps = {
  children: ReactNode;
};

/**
 * Public marketing shell — separate from authenticated AppShell navigation.
 */
export function PublicSiteShell({ children }: PublicSiteShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-bg-surface focus:px-3 focus:py-2 focus:shadow"
      >
        Skip to content
      </a>

      <PublicSiteHeader />

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-border bg-bg-navigation text-text-inverse">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-10 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="space-y-3">
            <BrandMark className="bg-bg-surface" />
            <p className="max-w-sm text-sm leading-6 text-text-inverse/80">
              Local-first stall operations with authorized cloud reporting. Sync is not a backup.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <nav aria-label="Product" className="space-y-2 text-sm">
              <p className="font-semibold text-text-inverse">Product</p>
              <FooterLink href="/features">Features</FooterLink>
              <FooterLink href="/how-it-works">How it works</FooterLink>
              <FooterLink href="/downloads">Downloads</FooterLink>
              <FooterLink href="/setup">Setup guide</FooterLink>
            </nav>
            <nav aria-label="Footer" className="space-y-2 text-sm">
              <p className="font-semibold text-text-inverse">Support</p>
              <FooterLink href="/support">Support</FooterLink>
              <FooterLink href="/privacy">Privacy</FooterLink>
              <FooterLink href="/terms">Terms</FooterLink>
              <FooterLink href="/sign-in">Sign in</FooterLink>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="block text-text-inverse/80 underline-offset-4 hover:text-text-inverse hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </Link>
  );
}
