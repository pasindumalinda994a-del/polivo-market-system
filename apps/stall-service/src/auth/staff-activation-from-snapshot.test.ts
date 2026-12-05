import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  applyAccessConfigSnapshot,
  getConfigDomainState,
  getLocalInstallation,
  initializeNewDatabase,
  insertLocalStaff,
  insertStallBinding,
  type LocalDatabase,
  upsertHostEnrollment,
} from "@polivo/db-local";

import {
  listStaffActivationCandidates,
  readLocalSetupStatus,
  resolveActivationCapabilities,
  resolveStaffAccessRole,
} from "./staff-activation-from-snapshot.js";

const dirs: string[] = [];

function openTempDb(): LocalDatabase {
  const dir = mkdtempSync(join(tmpdir(), "polivo-staff-act-"));
  dirs.push(dir);
  return initializeNewDatabase(join(dir, "stall.sqlite"));
}

afterEach(() => {
  while (dirs.length > 0) {
    const dir = dirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("staff-activation-from-snapshot", () => {
  it("reports host and owner setup status from local rows", () => {
    const database = openTempDb();
    try {
      const now = "2026-11-23T10:00:00.000Z";
      const installation = getLocalInstallation(database);
      insertStallBinding(database, {
        stallId: "ten_1",
        tenantId: "ten_1",
        boundAt: now,
      });
      upsertHostEnrollment(database, {
        hostDeviceId: "host_1",
        installationId: installation.id,
        credentialRef: "cred_1",
        credentialVersion: 1,
        activationState: "activated",
        pendingOperationId: null,
        cloudDeviceId: "host_1",
        cloudStateRevision: 1,
        updatedAt: now,
      });
      insertLocalStaff(database, {
        id: "staff_owner",
        tenantId: "ten_1",
        staffCode: "OWNER1",
        displayName: "Owner",
        status: "active",
        isLocalOwner: true,
        cloudMembershipId: "mem_owner",
        createdAt: now,
        updatedAt: now,
      });

      expect(readLocalSetupStatus(database)).toEqual({
        hostActivated: true,
        localOwnerPresent: true,
        localOwnerStaffCode: "OWNER1",
        stallDisplayName: "ten_1",
      });
    } finally {
      database.close();
    }
  });

  it("lists non-owner memberships from the applied access snapshot", () => {
    const database = openTempDb();
    try {
      const now = "2026-11-23T10:00:00.000Z";
      insertStallBinding(database, {
        stallId: "ten_1",
        tenantId: "ten_1",
        boundAt: now,
      });
      const payload = {
        profiles: [],
        memberships: [
          {
            membershipId: "mem_cash",
            status: "active" as const,
            accessRole: "cashier" as const,
            capabilities: ["bills.create"],
            capabilitiesRevision: 3,
            updatedAt: now,
          },
          {
            membershipId: "mem_owner",
            status: "active" as const,
            accessRole: "owner" as const,
            capabilities: [],
            capabilitiesRevision: 1,
            updatedAt: now,
          },
        ],
        devices: [],
      };
      applyAccessConfigSnapshot(database, {
        revision: 7,
        publicationId: "pub_1",
        payloadHash: "a".repeat(64),
        payloadJson: JSON.stringify(payload),
        issuedAt: now,
        maxSnapshotAgeMs: 86_400_000,
        receivedAt: now,
        appliedAt: now,
        result: "applied",
        auditId: "audit_1",
      });
      expect(getConfigDomainState(database, "access").effectiveRevision).toBe(7);

      const candidates = listStaffActivationCandidates(database);
      expect(candidates.accessRevision).toBe(7);
      expect(candidates.items).toHaveLength(1);
      expect(candidates.items[0]?.membershipId).toBe("mem_cash");
      expect(candidates.items[0]?.localStaffCode).toBeNull();

      const resolved = resolveActivationCapabilities(database, {
        cloudMembershipId: "mem_cash",
      });
      expect(resolved).toMatchObject({
        capabilities: ["bills.create"],
        sourceRevision: 3,
      });
      expect(
        resolveStaffAccessRole(database, {
          cloudMembershipId: "mem_cash",
          isLocalOwner: false,
        }),
      ).toBe("cashier");
    } finally {
      database.close();
    }
  });

  it("resolves billing staff from the snapshot and does not invent a role", () => {
    const database = openTempDb();
    try {
      const now = "2026-11-23T10:00:00.000Z";
      insertStallBinding(database, {
        stallId: "ten_1",
        tenantId: "ten_1",
        boundAt: now,
      });
      applyAccessConfigSnapshot(database, {
        revision: 8,
        publicationId: "pub_2",
        payloadHash: "b".repeat(64),
        payloadJson: JSON.stringify({
          profiles: [],
          memberships: [
            {
              membershipId: "mem_bill",
              status: "active",
              accessRole: "billing_staff",
              capabilities: ["bills.create"],
              capabilitiesRevision: 1,
              updatedAt: now,
            },
          ],
          devices: [],
        }),
        issuedAt: now,
        maxSnapshotAgeMs: 86_400_000,
        receivedAt: now,
        appliedAt: now,
        result: "applied",
        auditId: "audit_2",
      });
      expect(
        resolveStaffAccessRole(database, {
          cloudMembershipId: "mem_bill",
          isLocalOwner: false,
        }),
      ).toBe("billing_staff");
      expect(
        resolveStaffAccessRole(database, {
          cloudMembershipId: "mem_missing",
          isLocalOwner: false,
        }),
      ).toBeNull();
      expect(
        resolveStaffAccessRole(database, {
          cloudMembershipId: null,
          isLocalOwner: true,
        }),
      ).toBe("owner");
    } finally {
      database.close();
    }
  });
});
