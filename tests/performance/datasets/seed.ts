import type { StallApp } from "../../../apps/stall-service/src/app.ts";
import type { LocalDatabase } from "@polivo/db-local";

import { mutationHeaders } from "../helpers/auth.ts";
import {
  finalizeSaleBill,
  openZeroAccounts,
  postPartialTraderReceipt,
  seedMinimalCatalog,
  type CatalogIds,
} from "../helpers/billing-client.ts";

async function openZeroAccountForParty(
  app: StallApp,
  partyKind: "farmer" | "trader",
  partyId: string,
  keyPrefix: string,
  cutoffDate = "2026-11-01",
): Promise<void> {
  const draft = await app.inject({
    method: "POST",
    url: "/openings/drafts",
    payload: {
      partyKind,
      partyId,
      direction: partyKind === "farmer" ? "stall_owes_farmer" : "buyer_owes_stall",
      amountMinor: 0,
      cutoffDate,
    },
    headers: mutationHeaders(`${keyPrefix}-prepare`),
  });
  if (draft.statusCode !== 200) {
    throw new Error(`opening draft failed: ${draft.statusCode} ${draft.body}`);
  }
  const body = draft.json() as { id: string; revision: number };
  const posted = await app.inject({
    method: "POST",
    url: `/openings/drafts/${body.id}/post`,
    payload: { expectedRevision: body.revision },
    headers: mutationHeaders(`${keyPrefix}-post`),
  });
  if (posted.statusCode !== 200) {
    throw new Error(`opening post failed: ${posted.statusCode} ${posted.body}`);
  }
}

export type DatasetProfile = "new-stall" | "typical-stall" | "large-history";

export type SeededStall = {
  catalog: CatalogIds;
  finalizedBills: number;
  payments: number;
  notes: string[];
};

function dateOffset(base: string, dayOffset: number): string {
  const d = new Date(`${base}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + dayOffset);
  return d.toISOString().slice(0, 10);
}

async function addExtraParties(
  app: StallApp,
  countFarmers: number,
  countTraders: number,
  catalog: CatalogIds,
  keyPrefix: string,
): Promise<void> {
  for (let i = 0; i < countFarmers; i += 1) {
    const shortCode = `F${i + 2}`;
    const displayName =
      i % 5 === 0
        ? `ගොවි ${i + 2} දීර්ඝ සිංහල නාමය පරීක්ෂණ වාර්තාව`
        : `Farmer ${i + 2}`;
    const res = await app.inject({
      method: "POST",
      url: "/farmers",
      payload: { shortCode, displayName },
      headers: mutationHeaders(`${keyPrefix}-farmer-${i}`),
    });
    if (res.statusCode !== 201) {
      throw new Error(`extra farmer failed: ${res.statusCode}`);
    }
    const id = (res.json() as { id: string }).id;
    catalog.farmerIds.push(id);
    await openZeroAccountForParty(app, "farmer", id, `${keyPrefix}-open-f-${i}`);
  }
  for (let i = 0; i < countTraders; i += 1) {
    const shortCode = `B${i + 2}`;
    const displayName =
      i % 5 === 0
        ? `වෙළෙන්දා ${i + 2} දීර්ඝ සිංහල නාමය`
        : `Buyer ${i + 2}`;
    const res = await app.inject({
      method: "POST",
      url: "/buyers",
      payload: { shortCode, displayName },
      headers: mutationHeaders(`${keyPrefix}-buyer-${i}`),
    });
    if (res.statusCode !== 201) {
      throw new Error(`extra buyer failed: ${res.statusCode}`);
    }
    const id = (res.json() as { id: string }).id;
    catalog.traderIds.push(id);
    await openZeroAccountForParty(app, "trader", id, `${keyPrefix}-open-t-${i}`);
  }
}

/**
 * Seed via supported domain HTTP operations only (no invalid synthetic rows).
 * large-history uses more parties and multi-day sales; uneven busy accounts intentional.
 */
export async function seedDataset(
  app: StallApp,
  profile: DatasetProfile,
  options?: { seed?: number },
): Promise<SeededStall> {
  const notes: string[] = [];
  if (profile === "new-stall") {
    notes.push("Bound database only; no catalog or sales.");
    return {
      catalog: {
        farmerId: "",
        traderId: "",
        vegetableId: "",
        packageTypeId: "",
        farmerIds: [],
        traderIds: [],
      },
      finalizedBills: 0,
      payments: 0,
      notes,
    };
  }

  const catalog = await seedMinimalCatalog(app, {
    keyPrefix: `ds-${profile}`,
    sinhala: true,
  });
  await openZeroAccounts(app, catalog.farmerId, catalog.traderId, `ds-${profile}-open`);

  let finalizedBills = 0;
  let payments = 0;
  const baseDate = "2026-11-20";

  if (profile === "typical-stall") {
    const smoke = process.env.POLIVO_PHASE43_SMOKE === "1";
    const billCount = smoke ? 6 : 24;
    notes.push(
      `ASSUME-TYPICAL: ~${billCount} finalized bills, partial payments; smoke=${smoke}.`,
    );
    for (let i = 0; i < billCount; i += 1) {
      const traderId = catalog.traderIds[i % catalog.traderIds.length] ?? catalog.traderId;
      const bill = await finalizeSaleBill(app, catalog, {
        key: `typical-sale-${i}`,
        businessDate: baseDate,
        traderId,
        lineCount: i % 3 === 0 ? 2 : 1,
      });
      finalizedBills += 1;
      if (i % 2 === 0) {
        await postPartialTraderReceipt(
          app,
          traderId,
          bill.traderBillId,
          50_000,
          `typical-pay-${i}`,
          baseDate,
        );
        payments += 1;
      }
    }
  }

  if (profile === "large-history") {
    const seed = options?.seed ?? 43;
    const smoke = process.env.POLIVO_PHASE43_SMOKE === "1";
    const extraFarmers = smoke ? 8 : 40;
    const extraTraders = smoke ? 4 : 20;
    const days = smoke ? 3 : 14;
    notes.push(
      `ASSUME-LARGE-HISTORY seed=${seed} smoke=${smoke}: extra parties, ${days} days, uneven busy trader/farmer; domain ops only.`,
    );
    await addExtraParties(app, extraFarmers, extraTraders, catalog, `large-${seed}`);
    // Make first few accounts "busy" by concentrating sales.
    for (let day = 0; day < days; day += 1) {
      const businessDate = dateOffset(baseDate, day);
      const billsToday = smoke ? 4 : day % 5 === 0 ? 18 : 8;
      for (let i = 0; i < billsToday; i += 1) {
        const busy = i < 4;
        const traderId = busy
          ? (catalog.traderIds[0] ?? catalog.traderId)
          : (catalog.traderIds[i % catalog.traderIds.length] ?? catalog.traderId);
        const farmerId = busy
          ? (catalog.farmerIds[0] ?? catalog.farmerId)
          : (catalog.farmerIds[i % catalog.farmerIds.length] ?? catalog.farmerId);
        const bill = await finalizeSaleBill(app, catalog, {
          key: `large-${day}-${i}`,
          businessDate,
          traderId,
          farmerId,
          lineCount: busy ? 3 : 1,
        });
        finalizedBills += 1;
        if (busy || i % 3 === 0) {
          await postPartialTraderReceipt(
            app,
            traderId,
            bill.traderBillId,
            75_000,
            `large-pay-${day}-${i}`,
            businessDate,
          );
          payments += 1;
        }
      }
    }
  }

  return { catalog, finalizedBills, payments, notes };
}

/** Row counts for documentation / invariants (post-seed). */
export function countCoreRows(local: LocalDatabase): Record<string, number> {
  const tables = [
    "farmers",
    "traders",
    "vegetables",
    "package_types",
    "sales",
    "sale_lines",
    "trader_bills",
    "payments",
    "ledger_postings",
    "sync_outbox",
    "audit_events",
  ];
  const out: Record<string, number> = {};
  for (const table of tables) {
    try {
      const row = local.db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number };
      out[table] = row.c;
    } catch {
      out[table] = -1;
    }
  }
  return out;
}

/**
 * Lightweight multi-stall fixture descriptors for cloud-scale documentation.
 * Does not provision 300–500 real cloud tenants in automated suites.
 */
export function buildMarketStallDescriptors(
  count: 300 | 500,
  tenantPrefix = "tenant-perf",
): Array<{ stallId: string; tenantId: string; hostId: string }> {
  return Array.from({ length: count }, (_, i) => ({
    stallId: `stall-perf-${String(i + 1).padStart(4, "0")}`,
    tenantId: `${tenantPrefix}-${String(Math.floor(i / 10) + 1).padStart(3, "0")}`,
    hostId: `host-perf-${String(i + 1).padStart(4, "0")}`,
  }));
}
