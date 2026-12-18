"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { UserButton } from "@clerk/nextjs";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  AppHeader,
  AppShell,
  BrandMark,
  Button,
  Input,
  Label,
  PageHeader,
  Textarea,
} from "@polivo/ui";

import type { MembershipSummary } from "@/lib/auth/membership-summary";
import { buildStallWorkspaceNav } from "@/lib/tenant/stall-nav";

export function StallProfileEditor(props: {
  tenantId: string;
  displayName: string;
  membership: MembershipSummary;
  initial: {
    displayName: string;
    timezone: string;
    marketLocation: string;
    contact: string;
    adminNotes: string;
    expectedRevision: number;
    status: string;
  };
  deliverySummary: string;
}) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(props.initial.displayName);
  const [timezone, setTimezone] = useState(props.initial.timezone);
  const [marketLocation, setMarketLocation] = useState(props.initial.marketLocation);
  const [contact, setContact] = useState(props.initial.contact);
  const [adminNotes, setAdminNotes] = useState(props.initial.adminNotes);
  const [expectedRevision, setExpectedRevision] = useState(props.initial.expectedRevision);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const navigation = buildStallWorkspaceNav({
    membership: props.membership,
    activeId: "profile",
  });

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(`/api/tenants/${encodeURIComponent(props.tenantId)}/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          timezone,
          marketLocation: marketLocation || undefined,
          contact: contact || undefined,
          adminNotes,
          expectedRevision,
        }),
      });
      const payload = (await response.json()) as {
        message?: string;
        profileRevision?: number;
      };
      if (!response.ok) {
        setError(payload.message ?? "Unable to save profile.");
        return;
      }
      if (payload.profileRevision) {
        setExpectedRevision(payload.profileRevision);
      }
      setMessage("Profile saved to cloud.");
      router.refresh();
    } catch {
      setError("Unable to save profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      brand={<BrandMark />}
      navigation={navigation}
      header={
        <AppHeader
          title="Stall administration"
          actions={
            <div className="flex items-center gap-3">
              <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                Scope: {props.displayName}
              </span>
              <Link
                className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
                href={`/tenants/${encodeURIComponent(props.tenantId)}`}
              >
                Reports
              </Link>
              <UserButton />
            </div>
          }
        />
      }
    >
      <PageHeader
        title="Stall profile"
        description={`Lifecycle status ${props.initial.status} is read-only. Suspend and archive actions are unavailable.`}
      />

      <Alert className="mb-4">
        <AlertTitle>Configuration delivery</AlertTitle>
        <AlertDescription>{props.deliverySummary}</AlertDescription>
      </Alert>

      <form
        className="space-y-4 rounded-lg border border-border bg-bg-surface p-5"
        onSubmit={onSubmit}
      >
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Save failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {message ? (
          <Alert>
            <AlertTitle>Saved</AlertTitle>
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="stall-display-name">Display name</Label>
            <Input
              id="stall-display-name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              required
              maxLength={128}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="stall-timezone">Timezone</Label>
            <Input
              id="stall-timezone"
              value={timezone}
              onChange={(event) => setTimezone(event.target.value)}
              required
              maxLength={64}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="stall-market">Market / location</Label>
            <Input
              id="stall-market"
              value={marketLocation}
              onChange={(event) => setMarketLocation(event.target.value)}
              maxLength={256}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="stall-contact">Contact</Label>
            <Input
              id="stall-contact"
              value={contact}
              onChange={(event) => setContact(event.target.value)}
              maxLength={256}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="stall-notes">Administrative notes</Label>
          <Textarea
            id="stall-notes"
            value={adminNotes}
            onChange={(event) => setAdminNotes(event.target.value)}
            maxLength={2000}
            rows={4}
          />
        </div>
        <p className="text-xs text-muted-foreground">Expected revision: {expectedRevision}</p>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save profile"}
          </Button>
          <Link
            className="inline-flex items-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
            href={`/tenants/${encodeURIComponent(props.tenantId)}/sync-diagnostics`}
          >
            Sync diagnostics
          </Link>
        </div>
      </form>
    </AppShell>
  );
}
