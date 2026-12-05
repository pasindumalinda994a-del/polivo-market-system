import {
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
  existsSync,
  unlinkSync,
} from "node:fs";
import { dirname, isAbsolute, join, normalize, resolve, sep } from "node:path";

import {
  RECOVERY_JOB_STATES,
  RECOVERY_PROTOCOL_VERSION,
  recoveryAssessmentSchema,
  type RecoveryAssessment,
  type RecoveryAuthAction,
  type RecoveryJobState,
  type RecoveryScenario,
} from "@polivo/contracts";

export type RecoveryJournalRecord = {
  protocolVersion: typeof RECOVERY_PROTOCOL_VERSION;
  recoveryJobId: string;
  scenario: RecoveryScenario;
  state: RecoveryJobState;
  stallId: string;
  tenantId: string;
  backupId: string;
  backupChecksumSha256: string;
  artifactSource: "local" | "off_host" | "cloud";
  artifactPath: string | null;
  candidateDir: string | null;
  candidateDbPath: string | null;
  preMigrationCandidatePath: string | null;
  preservedLiveDbPath: string | null;
  destinationHostDeviceId: string | null;
  expectedAuthorityRevision: number | null;
  planFingerprint: string | null;
  oldHostIsolationAttested: boolean;
  maintenanceActive: boolean;
  recoveryModeActive: boolean;
  billingBlockedForNumbering: boolean;
  failureStage: RecoveryJobState | null;
  errorCode: string | null;
  errorMessage: string | null;
  allowedNextActions: RecoveryAuthAction[];
  assessment: RecoveryAssessment | null;
  validationResults: Record<string, unknown>;
  cutoverProgress: Record<string, unknown>;
  actorStaffId: string | null;
  actorDeviceId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type MaintenanceLock = {
  recoveryJobId: string;
  acquiredAt: string;
  reason: string;
};

function assertAbsoluteRoot(root: string): string {
  if (!isAbsolute(root)) {
    throw new Error("Recovery root must be an absolute path.");
  }
  return resolve(normalize(root));
}

export function defaultRecoveryRoot(credentialRoot: string): string {
  return join(credentialRoot, "recovery");
}

export function resolveRecoveryRoot(envValue: string | undefined, credentialRoot: string): string {
  if (envValue && envValue.trim().length > 0) {
    return assertAbsoluteRoot(envValue.trim());
  }
  return assertAbsoluteRoot(defaultRecoveryRoot(credentialRoot));
}

export function ensureRecoveryRoot(root: string): void {
  mkdirSync(root, { recursive: true });
  mkdirSync(join(root, "jobs"), { recursive: true });
  mkdirSync(join(root, "candidates"), { recursive: true });
  mkdirSync(join(root, "preserved"), { recursive: true });
  mkdirSync(join(root, "quarantine"), { recursive: true });
}

function journalPath(root: string, recoveryJobId: string): string {
  const safe = recoveryJobId.replace(/[^a-zA-Z0-9._-]/g, "_");
  return join(root, "jobs", `${safe}.json`);
}

function activePointerPath(root: string): string {
  return join(root, "active-job.json");
}

function maintenanceLockPath(root: string): string {
  return join(root, "maintenance.lock.json");
}

function atomicWriteJson(path: string, value: unknown): void {
  const dir = dirname(path);
  mkdirSync(dir, { recursive: true });
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, { encoding: "utf8" });
  renameSync(tmp, path);
}

export function writeRecoveryJournal(root: string, record: RecoveryJournalRecord): void {
  ensureRecoveryRoot(root);
  atomicWriteJson(journalPath(root, record.recoveryJobId), record);
  atomicWriteJson(activePointerPath(root), {
    recoveryJobId: record.recoveryJobId,
    updatedAt: record.updatedAt,
  });
}

function sanitizeJournalAssessment(
  assessment: unknown,
): RecoveryAssessment | null {
  if (assessment == null) {
    return null;
  }
  const parsed = recoveryAssessmentSchema.safeParse(assessment);
  return parsed.success ? parsed.data : null;
}

export function readRecoveryJournal(
  root: string,
  recoveryJobId: string,
): RecoveryJournalRecord | null {
  const path = journalPath(root, recoveryJobId);
  if (!existsSync(path)) {
    return null;
  }
  const raw = JSON.parse(readFileSync(path, "utf8")) as RecoveryJournalRecord;
  if (!(RECOVERY_JOB_STATES as readonly string[]).includes(raw.state)) {
    throw new Error(`Invalid recovery job state in journal: ${String(raw.state)}`);
  }
  // Outdated assessments (e.g. pre-evidence) must not fail workspace/API parse.
  // Do not invent numbering floors — force re-assess instead.
  const hadAssessment = raw.assessment != null;
  const assessment = sanitizeJournalAssessment(raw.assessment);
  return {
    ...raw,
    assessment,
    // Preserve a hint when stored assessment was present but schema-invalid.
    errorMessage:
      hadAssessment && assessment === null && !raw.errorMessage
        ? "Stored assessment is outdated; run Prepare & assess again."
        : raw.errorMessage,
  };
}

export function readActiveRecoveryJobId(root: string): string | null {
  const path = activePointerPath(root);
  if (!existsSync(path)) {
    return null;
  }
  const raw = JSON.parse(readFileSync(path, "utf8")) as { recoveryJobId?: string };
  return raw.recoveryJobId ?? null;
}

export function readActiveRecoveryJournal(root: string): RecoveryJournalRecord | null {
  const id = readActiveRecoveryJobId(root);
  if (!id) {
    return null;
  }
  return readRecoveryJournal(root, id);
}

export function writeMaintenanceLock(root: string, lock: MaintenanceLock): void {
  ensureRecoveryRoot(root);
  atomicWriteJson(maintenanceLockPath(root), lock);
}

export function readMaintenanceLock(root: string): MaintenanceLock | null {
  const path = maintenanceLockPath(root);
  if (!existsSync(path)) {
    return null;
  }
  return JSON.parse(readFileSync(path, "utf8")) as MaintenanceLock;
}

export function clearMaintenanceLock(root: string): void {
  const path = maintenanceLockPath(root);
  if (existsSync(path)) {
    atomicWriteJson(`${path}.cleared`, { clearedAt: new Date().toISOString() });
    try {
      unlinkSync(path);
    } catch {
      // ignore
    }
  }
}

export function isMaintenanceActive(root: string): boolean {
  return readMaintenanceLock(root) !== null;
}

export function candidateStagingDir(root: string, recoveryJobId: string): string {
  const safe = recoveryJobId.replace(/[^a-zA-Z0-9._-]/g, "_");
  const dir = join(root, "candidates", safe);
  const resolvedRoot = assertAbsoluteRoot(root);
  const resolved = resolve(dir);
  const rootWithSep = resolvedRoot.endsWith(sep) ? resolvedRoot : `${resolvedRoot}${sep}`;
  if (!resolved.startsWith(rootWithSep)) {
    throw new Error("Candidate path escapes recovery root.");
  }
  return resolved;
}

export function allowedActionsForState(state: RecoveryJobState): RecoveryAuthAction[] {
  switch (state) {
    case "requested":
    case "artifact_acquired":
      return ["inspect", "prepare", "cancel", "view_diagnostics"];
    case "artifact_verified":
    case "candidate_prepared":
    case "candidate_migrated":
      return ["inspect", "prepare", "cancel", "view_diagnostics"];
    case "data_reconciliation_required":
      return ["inspect", "view_diagnostics", "cancel"];
    case "ready_for_cutover":
      return ["authorize_restore", "authorize_replace", "cutover", "cancel", "view_diagnostics"];
    case "maintenance_entered":
    case "authority_transfer_pending":
    case "database_installed":
    case "access_refresh_pending":
    case "final_validation":
      return ["cutover", "view_diagnostics"];
    case "activated":
      return ["view_diagnostics"];
    case "blocked":
    case "failed":
      return ["view_diagnostics", "cancel"];
    case "cancelled":
      return ["view_diagnostics"];
    default:
      return ["view_diagnostics"];
  }
}
