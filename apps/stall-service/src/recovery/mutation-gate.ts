import {
  isMaintenanceActive,
  readActiveRecoveryJournal,
  type RecoveryJournalRecord,
} from "./journal.js";

/**
 * Transaction-boundary gate for financial mutations during recovery/maintenance.
 * UI gating alone is insufficient (ADR 0026).
 */
export function assertBusinessWritesAllowed(recoveryRoot: string): void {
  if (isMaintenanceActive(recoveryRoot)) {
    throw new Error(
      "Stall is in recovery maintenance mode. Financial mutations are rejected until activation completes.",
    );
  }
  const journal = readActiveRecoveryJournal(recoveryRoot);
  if (journal && isRestrictedRecoveryState(journal)) {
    throw new Error(
      `Stall is in restricted recovery mode (state=${journal.state}). Business writes are disabled.`,
    );
  }
}

export function isRestrictedRecoveryState(journal: RecoveryJournalRecord): boolean {
  if (journal.recoveryModeActive && journal.state !== "activated") {
    return true;
  }
  if (journal.maintenanceActive) {
    return true;
  }
  return [
    "maintenance_entered",
    "authority_transfer_pending",
    "database_installed",
    "access_refresh_pending",
    "final_validation",
  ].includes(journal.state);
}

export function isBillingBlocked(recoveryRoot: string): boolean {
  const journal = readActiveRecoveryJournal(recoveryRoot);
  if (!journal) {
    return false;
  }
  return journal.billingBlockedForNumbering || journal.assessment?.documentNumbering.billingBlockedUntilNumberingDecision === true;
}
