import { afterEach, describe, expect, it } from "vitest";

import { buildTestApp } from "../../apps/stall-service/src/testing/build-test-app.ts";
import { cleanupTempDatabases, createTempDbPath, initBoundDatabase } from "./helpers/temp-db.ts";

type StallApp = ReturnType<typeof buildTestApp>;

const openApps: StallApp[] = [];

afterEach(async () => {
  while (openApps.length > 0) {
    const app = openApps.pop();
    if (app !== undefined) {
      await app.close();
    }
  }
  cleanupTempDatabases();
});

const AUTH_HEADERS = {
  "x-polivo-device-id": "test-device",
  "x-polivo-device-signed-at": "2026-11-09T08:00:00.000Z",
  "x-polivo-device-signature": "test-signature",
  "x-polivo-session": "test-session-secret",
};

function headers(idempotencyKey: string): Record<string, string> {
  return { ...AUTH_HEADERS, "idempotency-key": idempotencyKey };
}

describe("phase 43C party identity", () => {
  it("reuses a temporary buyer, rejects the permanent collision, and hides it from the master list", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-identity-", "buyers.sqlite"));
    const app = buildTestApp({ database: local });
    openApps.push(app);

    const created = await app.inject({
      method: "POST",
      url: "/buyers/temporary",
      payload: { shortCode: "ka." },
      headers: headers("temp-1"),
    });
    expect(created.statusCode).toBe(200);
    const first = created.json();
    expect(first).toMatchObject({
      shortCode: "ka.",
      registrationClassification: "temporary",
      normalizedCode: "KA",
    });

    const again = await app.inject({
      method: "POST",
      url: "/buyers/temporary",
      payload: { shortCode: "KA." },
      headers: headers("temp-2"),
    });
    expect(again.statusCode).toBe(200);
    expect(again.json().id).toBe(first.id);

    const permanent = await app.inject({
      method: "POST",
      url: "/buyers",
      payload: { shortCode: "KA", displayName: "Someone else" },
      headers: headers("perm-1"),
    });
    expect(permanent.statusCode).toBe(409);

    const master = await app.inject({
      method: "GET",
      url: "/buyers?active=all",
      headers: AUTH_HEADERS,
    });
    expect(master.json().items).toEqual([]);

    const suggestions = await app.inject({
      method: "GET",
      url: "/buyers/identity-suggestions?q=ka",
      headers: AUTH_HEADERS,
    });
    expect(suggestions.statusCode).toBe(200);
    expect(suggestions.json().items).toHaveLength(1);

    const farmer = await app.inject({
      method: "POST",
      url: "/farmers",
      payload: { shortCode: "KA", displayName: "Farmer KA" },
      headers: headers("farmer-ka"),
    });
    expect(farmer.statusCode).toBe(201);

    const dotted = await app.inject({
      method: "POST",
      url: "/farmers",
      payload: { shortCode: "MA.", displayName: "Not temporary here" },
      headers: headers("farmer-dot"),
    });
    expect(dotted.statusCode).toBe(400);

    const missing = await app.inject({
      method: "GET",
      url: "/buyers/identity-resolve?code=ZZ",
      headers: AUTH_HEADERS,
    });
    expect(missing.statusCode).toBe(404);
  });

  it("returns the same temporary farmer when two creates race, auto-opens zero accounts, and enforces temporary code lock until settled", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-identity-", "race.sqlite"));
    const app = buildTestApp({ database: local });
    openApps.push(app);

    const [first, second] = await Promise.all([
      app.inject({
        method: "POST",
        url: "/farmers/temporary",
        payload: { shortCode: "SU." },
        headers: headers("race-1"),
      }),
      app.inject({
        method: "POST",
        url: "/farmers/temporary",
        payload: { shortCode: "su." },
        headers: headers("race-2"),
      }),
    ]);
    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);
    expect(second.json().id).toBe(first.json().id);
    expect(
      local.db.prepare(`SELECT COUNT(*) AS c FROM farmers WHERE normalized_code = 'SU'`).get(),
    ).toEqual({ c: 1 });

    // Manual opening-balance writes remain blocked for temporary parties.
    const opening = await app.inject({
      method: "POST",
      url: "/openings/drafts",
      payload: {
        partyKind: "farmer",
        partyId: first.json().id,
        direction: "stall_owes_farmer",
        amountMinor: 0,
        cutoffDate: "2026-11-01",
      },
      headers: headers("open-temp"),
    });
    expect(opening.statusCode).toBe(400);
    expect(opening.json().issues[0].code).toBe("TEMPORARY_PARTY");

    // Temporary parties are automatically opened_zero on creation.
    const farmerAccount = local.db
      .prepare(`SELECT opening_status FROM party_accounts WHERE party_kind = 'farmer' AND party_id = ?`)
      .get(first.json().id) as { opening_status: string } | undefined;
    expect(farmerAccount?.opening_status).toBe("opened_zero");

    const commission = await app.inject({
      method: "POST",
      url: "/commission-policy/activate",
      payload: {
        expectedRevision: 1,
        bands: [{ id: "band-all", minPricePerKgMinor: 0, maxPricePerKgMinor: null, ratePerKgMinor: 1_000 }],
      },
      headers: headers("temp-commission"),
    });
    expect(commission.statusCode).toBe(200);

    const vegetable = await app.inject({
      method: "POST",
      url: "/vegetables",
      payload: { shortCode: "CARROT", displayName: "Carrot" },
      headers: headers("veg"),
    });
    const packageType = await app.inject({
      method: "POST",
      url: "/package-types",
      payload: { shortCode: "BAG", displayName: "Bag" },
      headers: headers("pkg"),
    });
    const buyer = await app.inject({
      method: "POST",
      url: "/buyers/temporary",
      payload: { shortCode: "BX." },
      headers: headers("temp-buyer"),
    });
    expect(buyer.statusCode).toBe(200);

    // 1. Draft and finalize a bill with BOTH a temporary buyer (BX.) and temporary farmer (SU.).
    const draft = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: buyer.json().id,
        businessDate: "2026-11-10",
        lines: [
          {
            farmerId: first.json().id,
            vegetableId: vegetable.json().id,
            packageTypeId: packageType.json().id,
            unitPricePerKgMinor: 20_000,
            weights: {
              packagingWeightHundredths: 0,
              rows: [{ rowKey: "1", grossWeightHundredths: 1000 }],
            },
          },
        ],
      },
      headers: headers("sale-temp"),
    });
    expect(draft.statusCode).toBe(201);
    const saleId = draft.json().id as string;
    const saleLineId = draft.json().lines[0].lineId as string;

    const preview = await app.inject({
      method: "POST",
      url: `/sales/drafts/${saleId}/preview`,
      headers: AUTH_HEADERS,
    });
    expect(preview.statusCode).toBe(200);
    expect(preview.json().readyToFinalize).toBe(true);

    const finalize = await app.inject({
      method: "POST",
      url: `/sales/drafts/${saleId}/finalize`,
      payload: {
        expectedRevision: draft.json().revision,
        expectedCalculationFingerprint: preview.json().calculationFingerprint,
      },
      headers: headers("finalize-temp"),
    });
    expect(finalize.statusCode).toBe(200);
    const traderBillId = finalize.json().traderBillId as string;
    const traderBillTotal = finalize.json().bill.totalAmountMinor as number;
    expect(traderBillTotal).toBe(200_000);

    // 2. Temporary buyer code BX. stays locked while its finalized bill is unpaid.
    const blockedBuyerReuse = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: buyer.json().id,
        businessDate: "2026-11-11",
        lines: [],
      },
      headers: headers("reuse-buyer-unpaid"),
    });
    expect(blockedBuyerReuse.statusCode).toBe(409);
    expect(blockedBuyerReuse.json().message).toMatch(/Receive full payment/);

    // Partial payment keeps BX. locked.
    const partialPreview = await app.inject({
      method: "POST",
      url: "/payments/preview",
      payload: {
        partyKind: "trader",
        partyId: buyer.json().id,
        direction: "receive",
        method: "cash",
        amountMinor: 50_000,
        businessDate: "2026-11-10",
        allocations: [
          { obligationKind: "trader_bill", targetId: traderBillId, appliedAmountMinor: 50_000 },
        ],
      },
      headers: AUTH_HEADERS,
    });
    expect(partialPreview.statusCode).toBe(200);
    expect(partialPreview.json().blockingErrors).toEqual([]);
    const partialPost = await app.inject({
      method: "POST",
      url: "/payments",
      payload: {
        partyKind: "trader",
        partyId: buyer.json().id,
        direction: "receive",
        method: "cash",
        amountMinor: 50_000,
        businessDate: "2026-11-10",
        allocations: [
          { obligationKind: "trader_bill", targetId: traderBillId, appliedAmountMinor: 50_000 },
        ],
        previewFingerprint: partialPreview.json().previewFingerprint,
      },
      headers: headers("pay-buyer-partial"),
    });
    expect(partialPost.statusCode).toBe(201);

    const stillBlockedBuyerReuse = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: buyer.json().id,
        businessDate: "2026-11-11",
        lines: [],
      },
      headers: headers("reuse-buyer-partial"),
    });
    expect(stillBlockedBuyerReuse.statusCode).toBe(409);

    // Remaining payment clears BX. (fully_paid) → code can now be reused for another bill!
    const restPreview = await app.inject({
      method: "POST",
      url: "/payments/preview",
      payload: {
        partyKind: "trader",
        partyId: buyer.json().id,
        direction: "receive",
        method: "cash",
        amountMinor: 150_000,
        businessDate: "2026-11-10",
        allocations: [
          { obligationKind: "trader_bill", targetId: traderBillId, appliedAmountMinor: 150_000 },
        ],
      },
      headers: AUTH_HEADERS,
    });
    expect(restPreview.statusCode).toBe(200);
    const restPost = await app.inject({
      method: "POST",
      url: "/payments",
      payload: {
        partyKind: "trader",
        partyId: buyer.json().id,
        direction: "receive",
        method: "cash",
        amountMinor: 150_000,
        businessDate: "2026-11-10",
        allocations: [
          { obligationKind: "trader_bill", targetId: traderBillId, appliedAmountMinor: 150_000 },
        ],
        previewFingerprint: restPreview.json().previewFingerprint,
      },
      headers: headers("pay-buyer-full"),
    });
    expect(restPost.statusCode).toBe(201);

    // 3. Issue farmer bill for temporary farmer SU. → locks SU. until farmer is paid!
    const fbPreview = await app.inject({
      method: "POST",
      url: "/farmer-bills/preview",
      payload: {
        farmerId: first.json().id,
        businessDate: "2026-11-10",
        sourceLineIds: [saleLineId],
      },
      headers: AUTH_HEADERS,
    });
    expect(fbPreview.statusCode).toBe(200);
    const fbIssue = await app.inject({
      method: "POST",
      url: "/farmer-bills/issue",
      payload: {
        farmerId: first.json().id,
        businessDate: "2026-11-10",
        sourceLineIds: [saleLineId],
        expectedSelectionFingerprint: fbPreview.json().selectionFingerprint,
      },
      headers: headers("issue-temp-fb"),
    });
    expect(fbIssue.statusCode).toBe(201);
    const farmerReceives = fbIssue.json().bill.totalFarmerReceivesMinor as number;

    // Attempting to reuse SU. on a new buyer draft while its farmer bill is unpaid → 409.
    const blockedFarmerReuse = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: buyer.json().id,
        businessDate: "2026-11-11",
        lines: [
          {
            farmerId: first.json().id,
            vegetableId: vegetable.json().id,
            packageTypeId: packageType.json().id,
            unitPricePerKgMinor: 20_000,
            weights: {
              packagingWeightHundredths: 0,
              rows: [{ rowKey: "1", grossWeightHundredths: 500 }],
            },
          },
        ],
      },
      headers: headers("reuse-farmer-unpaid"),
    });
    expect(blockedFarmerReuse.statusCode).toBe(409);

    // Pay temporary farmer SU. in full → unlocks SU. for reuse!
    const farmerPayPreview = await app.inject({
      method: "POST",
      url: "/payments/preview",
      payload: {
        partyKind: "farmer",
        partyId: first.json().id,
        direction: "pay",
        method: "cash",
        amountMinor: farmerReceives,
        businessDate: "2026-11-10",
        allocations: [
          {
            obligationKind: "farmer_sale_line",
            targetId: saleLineId,
            appliedAmountMinor: farmerReceives,
          },
        ],
      },
      headers: AUTH_HEADERS,
    });
    expect(farmerPayPreview.statusCode).toBe(200);
    expect(farmerPayPreview.json().blockingErrors).toEqual([]);
    const farmerPayPost = await app.inject({
      method: "POST",
      url: "/payments",
      payload: {
        partyKind: "farmer",
        partyId: first.json().id,
        direction: "pay",
        method: "cash",
        amountMinor: farmerReceives,
        businessDate: "2026-11-10",
        allocations: [
          {
            obligationKind: "farmer_sale_line",
            targetId: saleLineId,
            appliedAmountMinor: farmerReceives,
          },
        ],
        previewFingerprint: farmerPayPreview.json().previewFingerprint,
      },
      headers: headers("pay-farmer-full"),
    });
    expect(farmerPayPost.statusCode).toBe(201);

    // Both BX. and SU. are now cleared and reusable on a brand-new bill!
    const reusedDraft = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: buyer.json().id,
        businessDate: "2026-11-11",
        lines: [
          {
            farmerId: first.json().id,
            vegetableId: vegetable.json().id,
            packageTypeId: packageType.json().id,
            unitPricePerKgMinor: 20_000,
            weights: {
              packagingWeightHundredths: 0,
              rows: [{ rowKey: "1", grossWeightHundredths: 500 }],
            },
          },
        ],
      },
      headers: headers("reuse-both-cleared"),
    });
    expect(reusedDraft.statusCode).toBe(201);
  });

  it("records a deactivation reason without removing the buyer", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-identity-", "reason.sqlite"));
    const app = buildTestApp({ database: local });
    openApps.push(app);
    const created = await app.inject({
      method: "POST",
      url: "/buyers",
      payload: { shortCode: "NI", displayName: "Nimal" },
      headers: headers("create-ni"),
    });
    const buyer = created.json();
    const status = await app.inject({
      method: "PATCH",
      url: `/buyers/${buyer.id}/status`,
      payload: { expectedRevision: 1, status: "inactive", reason: "Left the market" },
      headers: headers("status-ni"),
    });
    expect(status.statusCode).toBe(200);
    expect(status.json().id).toBe(buyer.id);
    expect(status.json().isActive).toBe(false);
    const audit = local.db
      .prepare(`SELECT reason FROM audit_events WHERE action = 'buyer.status_changed'`)
      .get() as { reason: string };
    expect(audit.reason).toBe("Left the market");
  });

  it("auto-opens newly registered permanent buyer and farmer accounts on first finalize and allows immediate cash receipt", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-identity-", "auto-open.sqlite"));
    const app = buildTestApp({ database: local });
    openApps.push(app);

    const commission = await app.inject({
      method: "POST",
      url: "/commission-policy/activate",
      payload: {
        expectedRevision: 1,
        bands: [{ id: "band-all", minPricePerKgMinor: 0, maxPricePerKgMinor: null, ratePerKgMinor: 1_000 }],
      },
      headers: headers("auto-open-commission"),
    });
    expect(commission.statusCode).toBe(200);

    const vegetable = await app.inject({
      method: "POST",
      url: "/vegetables",
      payload: { shortCode: "CARROT", displayName: "Carrot" },
      headers: headers("auto-open-veg"),
    });
    const packageType = await app.inject({
      method: "POST",
      url: "/package-types",
      payload: { shortCode: "BAG", displayName: "Bag" },
      headers: headers("auto-open-pkg"),
    });
    // Newly registered permanent buyer & farmer — NO manual opening-balance step.
    const buyer = await app.inject({
      method: "POST",
      url: "/buyers",
      payload: { shortCode: "NB", displayName: "New Buyer" },
      headers: headers("auto-open-buyer"),
    });
    expect(buyer.statusCode).toBe(201);
    const farmer = await app.inject({
      method: "POST",
      url: "/farmers",
      payload: { shortCode: "NF", displayName: "New Farmer" },
      headers: headers("auto-open-farmer"),
    });
    expect(farmer.statusCode).toBe(201);

    const draft = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId: buyer.json().id,
        businessDate: "2026-12-11",
        lines: [
          {
            farmerId: farmer.json().id,
            vegetableId: vegetable.json().id,
            packageTypeId: packageType.json().id,
            unitPricePerKgMinor: 20_000,
            weights: {
              packagingWeightHundredths: 0,
              rows: [{ rowKey: "1", grossWeightHundredths: 1000 }],
            },
          },
        ],
      },
      headers: headers("auto-open-draft"),
    });
    expect(draft.statusCode).toBe(201);

    const preview = await app.inject({
      method: "POST",
      url: `/sales/drafts/${draft.json().id}/preview`,
      headers: AUTH_HEADERS,
    });
    expect(preview.statusCode).toBe(200);

    const finalize = await app.inject({
      method: "POST",
      url: `/sales/drafts/${draft.json().id}/finalize`,
      payload: {
        expectedRevision: draft.json().revision,
        expectedCalculationFingerprint: preview.json().calculationFingerprint,
      },
      headers: headers("auto-open-finalize"),
    });
    expect(finalize.statusCode).toBe(200);
    const traderBillId = finalize.json().traderBillId as string;

    // Both accounts are now opened_zero and ready for immediate "Amount received today" cash receipt.
    const payPreview = await app.inject({
      method: "POST",
      url: "/payments/preview",
      payload: {
        partyKind: "trader",
        partyId: buyer.json().id,
        direction: "receive",
        method: "cash",
        amountMinor: 200_000,
        businessDate: "2026-12-11",
        allocations: [
          { obligationKind: "trader_bill", targetId: traderBillId, appliedAmountMinor: 200_000 },
        ],
      },
      headers: AUTH_HEADERS,
    });
    expect(payPreview.statusCode).toBe(200);
    expect(payPreview.json().blockingErrors).toEqual([]);

    const payPost = await app.inject({
      method: "POST",
      url: "/payments",
      payload: {
        partyKind: "trader",
        partyId: buyer.json().id,
        direction: "receive",
        method: "cash",
        amountMinor: 200_000,
        businessDate: "2026-12-11",
        allocations: [
          { obligationKind: "trader_bill", targetId: traderBillId, appliedAmountMinor: 200_000 },
        ],
        previewFingerprint: payPreview.json().previewFingerprint,
      },
      headers: headers("auto-open-pay"),
    });
    expect(payPost.statusCode).toBe(201);
  });

  it("keeps one open draft per working date and allows a later day to start its own", async () => {
    const local = initBoundDatabase(createTempDbPath("polivo-identity-", "temp-open-draft.sqlite"));
    const app = buildTestApp({ database: local });
    openApps.push(app);

    const buyer = await app.inject({
      method: "POST",
      url: "/buyers/temporary",
      payload: { shortCode: "gh." },
      headers: headers("temp-gh-buyer"),
    });
    expect(buyer.statusCode).toBe(200);
    const traderId = buyer.json().id as string;

    const first = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId,
        businessDate: "2026-12-07",
        lines: [],
      },
      headers: headers("temp-gh-draft-1"),
    });
    expect(first.statusCode).toBe(201);
    expect(first.json().draftReference).toMatch(/^D-/);

    // Same-date create → reopenable conflict (not the hard "complete or abandon" temp message).
    const sameDate = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId,
        businessDate: "2026-12-07",
        lines: [],
      },
      headers: headers("temp-gh-draft-same"),
    });
    expect(sameDate.statusCode).toBe(409);
    expect(sameDate.json().message).toMatch(/open bill for this working date/);
    expect(sameDate.json().message).not.toMatch(/Complete or abandon/);

    // A later working date starts its own draft. Yesterday's draft stays open.
    const otherDate = await app.inject({
      method: "POST",
      url: "/sales/drafts",
      payload: {
        traderId,
        businessDate: "2026-12-08",
        lines: [],
      },
      headers: headers("temp-gh-draft-other"),
    });
    expect(otherDate.statusCode).toBe(201);
    expect(otherDate.json().id).not.toBe(first.json().id);
    expect(otherDate.json().businessDate).toBe("2026-12-08");
    expect(otherDate.json().draftReference).toMatch(/^D-/);
    expect(otherDate.json().draftReference).not.toBe(first.json().draftReference);

    // Updating the earlier draft continues that bill.
    const updated = await app.inject({
      method: "PUT",
      url: `/sales/drafts/${first.json().id}`,
      payload: {
        expectedRevision: first.json().revision,
        traderId,
        businessDate: "2026-12-07",
        lines: [],
      },
      headers: headers("temp-gh-draft-update"),
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().id).toBe(first.json().id);
  });
});
