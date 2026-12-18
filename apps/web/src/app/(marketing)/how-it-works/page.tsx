import Link from "next/link";

import { Button } from "@polivo/ui";

import { PublicPage } from "@/components/public-page";
import { buildPublicMetadata } from "@/lib/public/metadata";

export const metadata = buildPublicMetadata({
  title: "How it works",
  description:
    "How the Polivo stall host, desktop terminals, local staff sign-in, and cloud web dashboard work together.",
  pathname: "/how-it-works",
});

const STEPS = [
  {
    title: "The stall host holds the database",
    body: "One computer is the authoritative host. It runs the local stall service and SQLite database. Turning the host off affects connected terminals. Local data requires a backup workflow separate from cloud sync.",
  },
  {
    title: "Desktop terminals connect to that host",
    body: "Additional computers install the desktop application and connect to the host over the local network. Terminal installation does not create another stall host. Trust pins and local staff sign-in are verified in the desktop app — this website does not probe private LAN addresses.",
  },
  {
    title: "Local operations follow stall policy",
    body: "Local staff authenticate on the desktop. Web membership is not a local staff account. An invitation to the web stall does not automatically create desktop credentials.",
  },
  {
    title: "Internet enables sync and web access",
    body: "When the host can reach the cloud, committed transactions synchronize for authorized reporting. The web dashboard shows data the cloud has received. It does not guarantee real-time balances or disaster recovery.",
  },
] as const;

const SETUP_ORDER = [
  "Create or join a stall with your online account.",
  "Complete the stall profile if required.",
  "Authorize and enroll the host on the designated computer.",
  "Complete first local owner setup on that host.",
  "Connect additional terminals to the enrolled host.",
] as const;

export default function HowItWorksPage() {
  return (
    <PublicPage
      title="How it works"
      description="Polivo separates local stall operations from cloud account administration and reporting."
      wide
    >
      <ol className="grid gap-4">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className="grid gap-4 rounded-lg border border-border bg-bg-surface p-5 sm:grid-cols-[3rem_minmax(0,1fr)] sm:p-6"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-bg-navigation text-sm font-semibold text-text-inverse">
              {index + 1}
            </span>
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-foreground">{step.title}</h2>
              <p className="text-base leading-7 text-muted-foreground">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="rounded-lg border border-border bg-bg-surface p-5 sm:p-6">
        <h2 className="text-xl font-semibold text-foreground">Setup order</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-base leading-7 text-muted-foreground">
          {SETUP_ORDER.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/setup">Open setup guide</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/downloads">Download desktop application</Link>
          </Button>
        </div>
      </section>
    </PublicPage>
  );
}
