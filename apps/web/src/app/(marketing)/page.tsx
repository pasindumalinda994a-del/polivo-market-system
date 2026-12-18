import Link from "next/link";
import { ArrowRight, Keyboard, MonitorSmartphone, ShieldCheck } from "lucide-react";

import { Button } from "@polivo/ui";

import { BillingProductPreview, ReportProductPreview } from "@/components/product-frame";
import { buildPublicMetadata, DEFAULT_DESCRIPTION } from "@/lib/public/metadata";

export const metadata = buildPublicMetadata({
  title: "Polivo",
  description: DEFAULT_DESCRIPTION,
  pathname: "/",
});

const PILLARS = [
  {
    title: "Local-first operations",
    body: "The stall host runs the service and SQLite database. Billing continues during internet outages while the host and local network remain available.",
    icon: MonitorSmartphone,
  },
  {
    title: "Keyboard-first billing",
    body: "Desktop terminals are built for fast farmer, vegetable, weight, and price entry with configurable commission rules.",
    icon: Keyboard,
  },
  {
    title: "Authorized web reporting",
    body: "Cloud reports use synchronized data only. Freshness is shown honestly — sync is not a backup, and web sign-in is not a local staff account.",
    icon: ShieldCheck,
  },
] as const;

const SETUP_STEPS = [
  "Create or join a stall with your online account.",
  "Authorize and enroll the host on the designated computer.",
  "Complete first local owner setup on that host.",
  "Connect additional terminals to the enrolled host.",
] as const;

export default function HomePage() {
  return (
    <div>
      <section className="border-b border-border bg-bg-base">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-14 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:py-20">
          <div className="polivo-enter space-y-6">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">
              Stall billing software
            </p>
            <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              Market stall billing that keeps working when the internet does not
            </h1>
            <p className="max-w-xl text-lg leading-8 text-muted-foreground">
              Polivo helps wholesale vegetable stalls manage farmers, buyers, package weights,
              commissions, bills, payments, and reports. One local host holds the stall database;
              additional terminals connect on the LAN; the web dashboard shows synchronized data for
              authorized users.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/sign-up">Get started</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/downloads">Download desktop application</Link>
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link
                href="/sign-in"
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
          <div className="polivo-enter">
            <BillingProductPreview />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-14 sm:py-16">
        <div className="mb-8 max-w-2xl space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            How a stall runs on Polivo
          </h2>
          <p className="text-base leading-7 text-muted-foreground">
            Local billing stays on the stall host. Authorized users review synchronized reports on
            the web.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {PILLARS.map((pillar) => (
            <article
              key={pillar.title}
              className="polivo-card-hover rounded-lg border border-border bg-bg-surface p-5"
            >
              <pillar.icon className="h-5 w-5 text-primary" aria-hidden="true" />
              <h3 className="mt-4 text-lg font-semibold text-foreground">{pillar.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{pillar.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-bg-surface">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-14 lg:grid-cols-2">
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              Read-only stall reports
            </h2>
            <p className="text-base leading-7 text-muted-foreground">
              The web dashboard shows synchronized sales, payments, outstanding balances, and bill
              history. Freshness is visible so delayed cloud data is not treated as current local
              state.
            </p>
            <Button asChild variant="outline">
              <Link href="/features">
                See implemented features
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <ReportProductPreview />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-14 sm:py-16">
        <div className="mb-8 max-w-2xl space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">Setup path</h2>
          <p className="text-base leading-7 text-muted-foreground">
            Create or join a stall online, then enroll the host and finish local owner setup.
          </p>
        </div>
        <ol className="grid gap-3 md:grid-cols-2">
          {SETUP_STEPS.map((step, index) => (
            <li
              key={step}
              className="flex gap-3 rounded-lg border border-border bg-bg-surface px-4 py-4"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-bg-navigation text-sm font-semibold text-text-inverse">
                {index + 1}
              </span>
              <p className="pt-1 text-sm leading-6 text-foreground">{step}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/setup">Open setup guide</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/how-it-works">How it works</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
