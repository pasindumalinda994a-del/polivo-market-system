import { useEffect, useState, useTransition } from "react";
import { Alert, AlertDescription, AlertTitle, Button, Input, Label } from "@polivo/ui";

import type { StaffActivationCandidate } from "../../preload/index";

export function StaffAdminPanel() {
  const [pending, startTransition] = useTransition();
  const [candidates, setCandidates] = useState<StaffActivationCandidate[]>([]);
  const [selectedMembershipId, setSelectedMembershipId] = useState("");
  const [manualMembershipId, setManualMembershipId] = useState("");
  const [staffCode, setStaffCode] = useState("");
  const [secret, setSecret] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  function loadCandidates(options?: { pullConfigFirst?: boolean }) {
    setError(null);
    startTransition(async () => {
      if (!window.polivoStaffAdmin) {
        setError("Staff admin bridge is unavailable.");
        return;
      }

      let refreshNote: string | null = null;
      if (options?.pullConfigFirst) {
        if (!window.polivoConfigSync?.refresh) {
          setError(
            "Access configuration refresh is unavailable. Open Settings → Access configuration, then try again.",
          );
          return;
        }
        const refresh = await window.polivoConfigSync.refresh();
        if (!refresh.ok) {
          setError(
            `${refresh.message} Membership list was not updated. Check that the stall host is online, then retry.`,
          );
          return;
        }
        const refreshState =
          refresh.data &&
          typeof refresh.data === "object" &&
          "status" in refresh.data &&
          refresh.data.status &&
          typeof refresh.data.status === "object" &&
          "state" in refresh.data.status &&
          typeof (refresh.data.status as { state?: unknown }).state === "string"
            ? (refresh.data.status as { state: string }).state
            : null;
        refreshNote =
          refreshState === "up_to_date"
            ? "Host access config is already current."
            : refreshState
              ? `Host access config refresh: ${refreshState.replaceAll("_", " ")}.`
              : "Host access config refreshed.";
      }

      const result = await window.polivoStaffAdmin.listActivationCandidates();
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setCandidates(result.items);
      if (
        selectedMembershipId &&
        !result.items.some((item) => item.membershipId === selectedMembershipId)
      ) {
        setSelectedMembershipId(result.items[0]?.membershipId ?? "");
      } else if (!selectedMembershipId && result.items[0]) {
        setSelectedMembershipId(result.items[0].membershipId);
      }
      const listNote = result.accessRevision
        ? `Loaded ${result.items.length} membership(s) from access revision ${result.accessRevision}.`
        : "No applied access snapshot yet. After an invite is accepted, use Refresh memberships so the host pulls access config, or paste a membership ID from the web Members page.";
      setInfo(refreshNote ? `${refreshNote} ${listNote}` : listNote);
    });
  }

  useEffect(() => {
    loadCandidates();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial load only
  }, []);

  function activate() {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      if (!window.polivoStaffAdmin) {
        setError("Staff admin bridge is unavailable.");
        return;
      }
      const membershipId = (selectedMembershipId || manualMembershipId).trim();
      if (!membershipId) {
        setError("Select or paste a membership ID.");
        return;
      }
      const selected = candidates.find((item) => item.membershipId === membershipId);
      const result = await window.polivoStaffAdmin.activateStaff({
        staffCode: staffCode.trim(),
        secret,
        cloudMembershipId: membershipId,
        displayName: displayName.trim() || undefined,
        capabilities: selected?.capabilities,
        sourceRevision: selected?.capabilitiesRevision,
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSecret("");
      setInfo(
        result.alreadyActive
          ? `Already active as staff code ${result.staffCode}.`
          : `Activated staff code ${result.staffCode}.`,
      );
      loadCandidates();
    });
  }

  const selected = candidates.find((item) => item.membershipId === selectedMembershipId);

  return (
    <section className="mb-6 space-y-3 rounded-md border border-border p-4">
      <h2 className="text-base font-semibold">Add cashier / billing staff</h2>
      <p className="text-sm text-muted-foreground">
        Invite the person on the web Members page first. After they accept, click{" "}
        <strong>Refresh memberships</strong> so this host pulls the latest access snapshot, then
        activate their local login. Permissions come from that snapshot when available.
      </p>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Staff activation failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {info ? (
        <Alert>
          <AlertTitle>Staff activation</AlertTitle>
          <AlertDescription>{info}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={pending}
          onClick={() => loadCandidates({ pullConfigFirst: true })}
        >
          Refresh memberships
        </Button>
      </div>

      {candidates.length > 0 ? (
        <div className="space-y-1">
          <Label htmlFor="staff-membership">Membership</Label>
          <select
            id="staff-membership"
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            value={selectedMembershipId}
            disabled={pending}
            onChange={(event) => setSelectedMembershipId(event.target.value)}
          >
            {candidates.map((item) => (
              <option key={item.membershipId} value={item.membershipId}>
                {item.accessRole.replaceAll("_", " ")} · {item.membershipId.slice(0, 12)}…
                {item.localStaffCode ? ` · local ${item.localStaffCode}` : ""}
              </option>
            ))}
          </select>
          {selected?.localStaffCode ? (
            <p className="text-sm text-muted-foreground">
              Already active locally as {selected.localStaffCode}.
            </p>
          ) : null}
        </div>
      ) : (
        <div className="space-y-1">
          <Label htmlFor="manual-membership">Membership ID (from web Members)</Label>
          <Input
            id="manual-membership"
            value={manualMembershipId}
            onChange={(event) => setManualMembershipId(event.target.value)}
            autoComplete="off"
            disabled={pending}
          />
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="new-staff-code">Staff code</Label>
          <Input
            id="new-staff-code"
            value={staffCode}
            onChange={(event) => setStaffCode(event.target.value)}
            autoComplete="off"
            disabled={pending}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="new-staff-secret">Secret</Label>
          <Input
            id="new-staff-secret"
            type="password"
            value={secret}
            onChange={(event) => setSecret(event.target.value)}
            autoComplete="new-password"
            disabled={pending}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="new-staff-name">Display name (optional)</Label>
          <Input
            id="new-staff-name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            autoComplete="off"
            disabled={pending}
          />
        </div>
      </div>

      <Button
        type="button"
        disabled={
          pending ||
          staffCode.trim().length < 2 ||
          secret.length < 4 ||
          !(selectedMembershipId || manualMembershipId).trim()
        }
        onClick={activate}
      >
        Activate local staff
      </Button>
    </section>
  );
}
