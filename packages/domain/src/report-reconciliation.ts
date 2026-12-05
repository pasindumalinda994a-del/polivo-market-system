export type ReportResultStatus =
  "error" | "stale" | "unavailable" | "incomplete" | "empty" | "current";

/**
 * Distinguish a failed query, a blocked source, a true empty committed set,
 * and a stale on-screen result. Incomplete limitations are not confirmed zeros.
 */
export function reportResultStatus(input: {
  failed: boolean;
  stale: boolean;
  emptyReason: "no_activity" | "data_unavailable" | "access_denied" | null;
  limitations: readonly string[];
}): ReportResultStatus {
  if (input.failed) return "error";
  if (input.stale) return "stale";
  if (input.emptyReason === "data_unavailable" || input.emptyReason === "access_denied") {
    return "unavailable";
  }
  const incomplete = input.limitations.some((line) =>
    /blocked|not yet determined|incomplete/i.test(line),
  );
  if (incomplete) return "incomplete";
  if (input.emptyReason === "no_activity") return "empty";
  return "current";
}

export type DashboardReportComparison = {
  sameStall: boolean;
  sameParty: boolean;
  sameDefinition: boolean;
  sameCutoff: boolean;
  comparable: boolean;
  /** Null when the scopes or cutoffs differ. A difference is not a defect and is not repaired. */
  amountsMatch: boolean | null;
  repair: false;
  explanation: string;
};

export function compareDashboardReportCutoff(input: {
  dashboardStallId: string;
  reportStallId: string;
  dashboardPartyId: string | null;
  reportPartyId: string | null;
  dashboardDefinition: string;
  reportDefinition: string;
  dashboardCutoffAt: string;
  reportCutoffAt: string;
  dashboardAmountMinor: number;
  reportAmountMinor: number;
}): DashboardReportComparison {
  const sameStall = input.dashboardStallId === input.reportStallId;
  const sameParty = input.dashboardPartyId === input.reportPartyId;
  const sameDefinition = input.dashboardDefinition === input.reportDefinition;
  const sameCutoff = input.dashboardCutoffAt === input.reportCutoffAt;
  const comparable = sameStall && sameParty && sameDefinition && sameCutoff;
  if (!comparable) {
    return {
      sameStall,
      sameParty,
      sameDefinition,
      sameCutoff,
      comparable: false,
      amountsMatch: null,
      repair: false,
      explanation:
        "Dashboard and report amounts use different scope or cutoff. Both can be correct. No repair is applied.",
    };
  }
  const amountsMatch = input.dashboardAmountMinor === input.reportAmountMinor;
  return {
    sameStall,
    sameParty,
    sameDefinition,
    sameCutoff,
    comparable: true,
    amountsMatch,
    repair: false,
    explanation: amountsMatch
      ? "Dashboard and report amounts match for the same stall, party, definition, and cutoff."
      : "Dashboard and report amounts differ for the same cutoff. No repair command is available.",
  };
}
