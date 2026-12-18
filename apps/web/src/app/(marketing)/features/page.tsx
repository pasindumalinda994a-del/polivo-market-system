import Link from "next/link";
import { Banknote, Keyboard, MonitorSmartphone, Printer, ShieldCheck, Sprout } from "lucide-react";

import { Button } from "@polivo/ui";

import { PublicPage } from "@/components/public-page";
import { buildPublicMetadata } from "@/lib/public/metadata";

export const metadata = buildPublicMetadata({
  title: "Features",
  description:
    "Farmer and buyer management, keyboard-first billing, commissions, payments, local multi-terminal operations, and authorized cloud reporting.",
  pathname: "/features",
});

const FEATURES = [
  {
    title: "Farmers, buyers, and catalog",
    body: "Register farmers and buyers with stall-scoped short codes. Maintain vegetable records, package types, and individual package weight entry used during billing.",
    icon: Sprout,
  },
  {
    title: "Keyboard-first billing and commissions",
    body: "Desktop billing is designed for fast entry. Configurable commission rules are applied by the stall service using the stall's approved policy. Buyer bills and farmer bills are generated from the same underlying sale records.",
    icon: Keyboard,
  },
  {
    title: "Payments and balances",
    body: "Record cash and bank payments, allocate them to bills, and track outstanding balances. Farmer cheque handover settlement is supported where configured; buyer cheques and cheque-clearance workflows that are not implemented are not claimed here.",
    icon: Banknote,
  },
  {
    title: "Statements, printing, and reports",
    body: "Local statements, print jobs with authorized reprints, and filtered reports/exports are available on the desktop. The web dashboard provides read-only financial reporting from synchronized cloud data, with visible freshness.",
    icon: Printer,
  },
  {
    title: "Local stall operations and cloud sync",
    body: "One authoritative host runs the local service and database. Additional terminals connect over the LAN with trust verification. When the internet is available, committed records synchronize to the cloud. Successful sync does not delete local records and is not a substitute for backups.",
    icon: MonitorSmartphone,
  },
  {
    title: "Staff permissions and devices",
    body: "Web memberships and invitations manage online access. Local staff accounts are separate and provisioned on the host. Owners manage permission profiles, devices, and enrollment through the stall administration screens.",
    icon: ShieldCheck,
  },
] as const;

export default function FeaturesPage() {
  return (
    <PublicPage
      title="Features"
      description="Capabilities that are implemented in Polivo today. Unfinished work is not advertised here."
      wide
    >
      <div className="grid gap-4 md:grid-cols-2">
        {FEATURES.map((feature) => (
          <article
            key={feature.title}
            className="polivo-card-hover rounded-lg border border-border bg-bg-surface p-5 sm:p-6"
          >
            <feature.icon className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-semibold text-foreground">{feature.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{feature.body}</p>
          </article>
        ))}
      </div>
      <p className="text-sm leading-6 text-muted-foreground">
        See the{" "}
        <Link
          href="/how-it-works"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          operating model
        </Link>{" "}
        and{" "}
        <Link href="/setup" className="font-medium text-primary underline-offset-4 hover:underline">
          setup guide
        </Link>{" "}
        for how these pieces fit together.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/sign-up">Get started</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/downloads">Download desktop application</Link>
        </Button>
      </div>
    </PublicPage>
  );
}
