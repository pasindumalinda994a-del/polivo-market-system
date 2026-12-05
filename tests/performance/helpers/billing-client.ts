import type { StallApp } from "../../../apps/stall-service/src/app.ts";
import { AUTH_HEADERS, mutationHeaders } from "./auth.ts";

export const PHASE43_BANDS = [
  {
    id: "band-low",
    minPricePerKgMinor: 0,
    maxPricePerKgMinor: 19_999,
    ratePerKgMinor: 500,
  },
  {
    id: "band-mid",
    minPricePerKgMinor: 20_000,
    maxPricePerKgMinor: 40_000,
    ratePerKgMinor: 1_500,
  },
  {
    id: "band-high",
    minPricePerKgMinor: 40_001,
    maxPricePerKgMinor: null,
    ratePerKgMinor: 5_000,
  },
] as const;

export type CatalogIds = {
  farmerId: string;
  traderId: string;
  vegetableId: string;
  packageTypeId: string;
  farmerIds: string[];
  traderIds: string[];
};

export type InjectResult = {
  statusCode: number;
  json: () => unknown;
  body: string;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value as Record<string, unknown>;
}

export async function seedMinimalCatalog(
  app: StallApp,
  options?: { keyPrefix?: string; sinhala?: boolean },
): Promise<CatalogIds> {
  const prefix = options?.keyPrefix ?? "seed";
  const farmerName = options?.sinhala
    ? "කොළඹ වෙළඳපොල ගොවි නාමය දීර්ඝ පරීක්ෂණය"
    : "Farmer One";
  const traderName = options?.sinhala
    ? "මහනුවර වෙළෙන්දා දීර්ඝ නාම පරීක්ෂණය"
    : "Buyer One";

  const farmer = await app.inject({
    method: "POST",
    url: "/farmers",
    payload: { shortCode: "F1", displayName: farmerName },
    headers: mutationHeaders(`${prefix}-farmer`),
  });
  if (farmer.statusCode !== 201) {
    throw new Error(`seed farmer failed: ${farmer.statusCode} ${farmer.body}`);
  }

  const buyer = await app.inject({
    method: "POST",
    url: "/buyers",
    payload: { shortCode: "B1", displayName: traderName },
    headers: mutationHeaders(`${prefix}-buyer`),
  });
  if (buyer.statusCode !== 201) {
    throw new Error(`seed buyer failed: ${buyer.statusCode} ${buyer.body}`);
  }

  const vegetable = await app.inject({
    method: "POST",
    url: "/vegetables",
    payload: { shortCode: "CARROT", displayName: "Carrot" },
    headers: mutationHeaders(`${prefix}-veg`),
  });
  if (vegetable.statusCode !== 201) {
    throw new Error(`seed vegetable failed: ${vegetable.statusCode}`);
  }

  const packageType = await app.inject({
    method: "POST",
    url: "/package-types",
    payload: { shortCode: "BAG", displayName: "Bag" },
    headers: mutationHeaders(`${prefix}-pkg`),
  });
  if (packageType.statusCode !== 201) {
    throw new Error(`seed package failed: ${packageType.statusCode}`);
  }

  const commission = await app.inject({
    method: "POST",
    url: "/commission-policy/activate",
    payload: { expectedRevision: 1, bands: PHASE43_BANDS },
    headers: mutationHeaders(`${prefix}-commission`),
  });
  if (commission.statusCode !== 200) {
    throw new Error(`seed commission failed: ${commission.statusCode} ${commission.body}`);
  }

  const farmerId = asRecord(farmer.json()).id as string;
  const traderId = asRecord(buyer.json()).id as string;
  return {
    farmerId,
    traderId,
    vegetableId: asRecord(vegetable.json()).id as string,
    packageTypeId: asRecord(packageType.json()).id as string,
    farmerIds: [farmerId],
    traderIds: [traderId],
  };
}

export async function openZeroAccounts(
  app: StallApp,
  farmerId: string,
  traderId: string,
  keyPrefix = "open",
  cutoffDate = "2026-11-01",
): Promise<void> {
  for (const [partyKind, partyId, key] of [
    ["farmer", farmerId, `${keyPrefix}-farmer`],
    ["trader", traderId, `${keyPrefix}-trader`],
  ] as const) {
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
      headers: mutationHeaders(`${key}-prepare`),
    });
    if (draft.statusCode !== 200) {
      throw new Error(`opening draft failed: ${draft.statusCode} ${draft.body}`);
    }
    const body = asRecord(draft.json());
    const posted = await app.inject({
      method: "POST",
      url: `/openings/drafts/${body.id}/post`,
      payload: { expectedRevision: body.revision },
      headers: mutationHeaders(`${key}-post`),
    });
    if (posted.statusCode !== 200) {
      throw new Error(`opening post failed: ${posted.statusCode} ${posted.body}`);
    }
  }
}

export async function searchFarmers(app: StallApp, q: string): Promise<InjectResult> {
  return app.inject({
    method: "GET",
    url: `/farmers?q=${encodeURIComponent(q)}&limit=20`,
    headers: AUTH_HEADERS,
  });
}

export async function searchBuyers(app: StallApp, q: string): Promise<InjectResult> {
  return app.inject({
    method: "GET",
    url: `/buyers?q=${encodeURIComponent(q)}&limit=20`,
    headers: AUTH_HEADERS,
  });
}

export async function finalizeSaleBill(
  app: StallApp,
  catalog: CatalogIds,
  options: {
    key: string;
    businessDate?: string;
    traderId?: string;
    farmerId?: string;
    unitPricePerKgMinor?: number;
    rows?: Array<{ rowKey: string; grossWeightHundredths: number }>;
    lineCount?: number;
  },
): Promise<{ saleId: string; traderBillId: string; billNumber: string; statusCode: number }> {
  const lineCount = options.lineCount ?? 1;
  const rows = options.rows ?? [
    { rowKey: "a", grossWeightHundredths: 5_000 },
    { rowKey: "b", grossWeightHundredths: 5_000 },
  ];
  const farmerId = options.farmerId ?? catalog.farmerId;
  const traderId = options.traderId ?? catalog.traderId;
  const lines = Array.from({ length: lineCount }, (_, i) => ({
    farmerId: catalog.farmerIds[i % catalog.farmerIds.length] ?? farmerId,
    vegetableId: catalog.vegetableId,
    packageTypeId: catalog.packageTypeId,
    unitPricePerKgMinor: options.unitPricePerKgMinor ?? 25_000,
    weights: {
      rows: rows.map((r, ri) => ({ ...r, rowKey: `${r.rowKey}-${i}-${ri}` })),
    },
  }));

  const draftResponse = await app.inject({
    method: "POST",
    url: "/sales/drafts",
    payload: {
      traderId,
      businessDate: options.businessDate ?? "2026-11-27",
      lines,
    },
    headers: mutationHeaders(`${options.key}-create`),
  });
  if (draftResponse.statusCode !== 201) {
    throw new Error(`draft create failed: ${draftResponse.statusCode} ${draftResponse.body}`);
  }
  const draft = asRecord(draftResponse.json());

  const preview = await app.inject({
    method: "POST",
    url: `/sales/drafts/${draft.id}/preview`,
    headers: AUTH_HEADERS,
  });
  if (preview.statusCode !== 200) {
    throw new Error(`preview failed: ${preview.statusCode} ${preview.body}`);
  }

  const finalized = await app.inject({
    method: "POST",
    url: `/sales/drafts/${draft.id}/finalize`,
    payload: {
      expectedRevision: draft.revision,
      expectedCalculationFingerprint: asRecord(preview.json()).calculationFingerprint,
    },
    headers: mutationHeaders(`${options.key}-finalize`),
  });
  if (finalized.statusCode !== 200) {
    throw new Error(`finalize failed: ${finalized.statusCode} ${finalized.body}`);
  }
  const result = asRecord(finalized.json());
  return {
    saleId: draft.id as string,
    traderBillId: result.traderBillId as string,
    billNumber: result.billNumber as string,
    statusCode: finalized.statusCode,
  };
}

export async function postPartialTraderReceipt(
  app: StallApp,
  traderId: string,
  traderBillId: string,
  amountMinor: number,
  key: string,
  businessDate = "2026-11-27",
): Promise<{ paymentId: string; statusCode: number }> {
  const body = {
    partyKind: "trader" as const,
    partyId: traderId,
    direction: "receive" as const,
    method: "cash" as const,
    amountMinor,
    businessDate,
    allocations: [
      {
        obligationKind: "trader_bill" as const,
        targetId: traderBillId,
        appliedAmountMinor: amountMinor,
      },
    ],
  };
  const preview = await app.inject({
    method: "POST",
    url: "/payments/preview",
    payload: body,
    headers: AUTH_HEADERS,
  });
  if (preview.statusCode !== 200) {
    throw new Error(`payment preview failed: ${preview.statusCode} ${preview.body}`);
  }
  const posted = await app.inject({
    method: "POST",
    url: "/payments",
    payload: {
      ...body,
      previewFingerprint: asRecord(preview.json()).previewFingerprint,
    },
    headers: mutationHeaders(key),
  });
  if (posted.statusCode !== 200 && posted.statusCode !== 201) {
    throw new Error(`payment post failed: ${posted.statusCode} ${posted.body}`);
  }
  return {
    paymentId: asRecord(posted.json()).id as string,
    statusCode: posted.statusCode,
  };
}

export async function getSalesSummary(
  app: StallApp,
  fromBusinessDate: string,
  toBusinessDate: string,
): Promise<InjectResult> {
  return app.inject({
    method: "GET",
    url: `/reports/sales_summary?fromBusinessDate=${fromBusinessDate}&toBusinessDate=${toBusinessDate}`,
    headers: AUTH_HEADERS,
  });
}

export async function getMonitoringStatus(app: StallApp): Promise<InjectResult> {
  return app.inject({
    method: "GET",
    url: "/monitoring/status",
    headers: AUTH_HEADERS,
  });
}

export async function explainQuery(
  localDb: { db: { prepare: (sql: string) => { all: (...args: unknown[]) => unknown[] } } },
  sql: string,
): Promise<unknown[]> {
  return localDb.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all();
}
