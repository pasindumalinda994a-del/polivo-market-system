import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BuyerBillPopup } from "./BuyerBillPopup";
import type { PopupContext } from "./popup-controller";

afterEach(() => {
  cleanup();
  delete (window as { polivoBuyers?: unknown }).polivoBuyers;
  delete (window as { polivoFarmers?: unknown }).polivoFarmers;
  delete (window as { polivoVegetables?: unknown }).polivoVegetables;
  delete (window as { polivoPackageTypes?: unknown }).polivoPackageTypes;
  delete (window as { polivoSalesBilling?: unknown }).polivoSalesBilling;
  delete (window as { polivoPayments?: unknown }).polivoPayments;
  delete (window as { polivoPrint?: unknown }).polivoPrint;
});

const workingDate = "2026-12-08";

const buyer = {
  id: "buyer-ks",
  shortCode: "KS",
  displayName: "Kasun",
  contactNumber: null,
  locality: null,
  isActive: true,
  revision: 1,
  registrationClassification: "permanent" as const,
  normalizedCode: "KS",
  createdAt: "2026-12-08T00:00:00.000Z",
  updatedAt: "2026-12-08T00:00:00.000Z",
};

const farmer = {
  id: "farmer-su",
  shortCode: "SU",
  displayName: "Sunil",
  contactNumber: null,
  locality: null,
  isActive: true,
  revision: 1,
  registrationClassification: "permanent" as const,
  normalizedCode: "SU",
  createdAt: "2026-12-08T00:00:00.000Z",
  updatedAt: "2026-12-08T00:00:00.000Z",
};

const vegetable = {
  id: "veg-tv19",
  shortCode: "TV19",
  displayName: "Tomato",
  isActive: true,
  revision: 1,
};

const packageType = {
  id: "pkg-bg1",
  shortCode: "bg1",
  displayName: "Bag",
  isActive: true,
  revision: 1,
};

const draftRecord = {
  id: "sale-ks",
  stallId: "stall-1",
  traderId: buyer.id,
  businessDate: workingDate,
  status: "draft" as const,
  revision: 3,
  draftReference: "D-00009",
  lines: [
    {
      lineId: "line-1",
      lineOrder: 1,
      farmerId: farmer.id,
      vegetableId: vegetable.id,
      packageTypeId: packageType.id,
      unitPricePerKgMinor: 10_000,
      packagingWeightHundredths: 0,
      weights: [{ rowKey: "a", grossWeightHundredths: 1_000 }],
      notes: null,
    },
  ],
  createdAt: "2026-12-08T01:00:00.000Z",
  updatedAt: "2026-12-08T02:00:00.000Z",
};

const postedBill = {
  id: "bill-1",
  billNumber: "T-444444",
  traderId: buyer.id,
  businessDate: workingDate,
  paymentStatus: "unpaid",
  totalAmountMinor: 200_000,
  status: "finalized",
  lines: [],
};

const preview = {
  saleId: draftRecord.id,
  draftRevision: draftRecord.revision,
  draftReference: draftRecord.draftReference,
  traderId: buyer.id,
  businessDate: workingDate,
  commissionPolicyId: "policy-1",
  commissionVersionId: "version-1",
  calculationFingerprint: "fp-1",
  readyToFinalize: true,
  issues: [],
  lines: [],
  totalSaleAmountMinor: 200_000,
  totalCommissionMinor: 0,
  totalTraderPaysMinor: 200_000,
  totalFarmerReceivesBeforeDeductionsMinor: 200_000,
};

const context: PopupContext = {
  popupType: "buyer_bill",
  mode: "existing",
  invokingControlId: "test-buyer-bill",
  partyId: null,
  billId: null,
  draftId: draftRecord.id,
  draftReference: draftRecord.draftReference,
  saleId: null,
  saleLineId: null,
  workingDate,
};

function installBridges(options: { order: string[]; payments: Record<string, unknown> }): {
  finalizeDraft: ReturnType<typeof vi.fn>;
  print: ReturnType<typeof vi.fn>;
} {
  const finalizeDraft = vi.fn(async () => {
    options.order.push("finalize");
    return { ok: true as const, data: { bill: postedBill } };
  });
  const print = vi.fn(async () => {
    options.order.push("print");
    return { ok: true as const, data: {} };
  });
  (window as { polivoBuyers?: unknown }).polivoBuyers = {
    get: vi.fn(async () => ({ ok: true as const, data: buyer })),
  };
  (window as { polivoFarmers?: unknown }).polivoFarmers = {
    get: vi.fn(async () => ({ ok: true as const, data: farmer })),
  };
  (window as { polivoVegetables?: unknown }).polivoVegetables = {
    get: vi.fn(async () => ({ ok: true as const, data: vegetable })),
  };
  (window as { polivoPackageTypes?: unknown }).polivoPackageTypes = {
    list: vi.fn(async () => ({
      ok: true as const,
      data: { items: [packageType], nextCursor: null },
    })),
  };
  (window as { polivoSalesBilling?: unknown }).polivoSalesBilling = {
    getDraft: vi.fn(async () => ({ ok: true as const, data: draftRecord })),
    listTraderBills: vi.fn(async () => ({
      ok: true as const,
      data: { items: [], nextCursor: null },
    })),
    previewDraft: vi.fn(async () => ({ ok: true as const, data: preview })),
    setFinalizeRecovery: vi.fn(async () => ({ ok: true as const, data: null })),
    clearFinalizeRecovery: vi.fn(async () => ({ ok: true as const, data: null })),
    finalizeDraft,
    getTraderBill: vi.fn(async () => ({
      ok: true as const,
      data: { ...postedBill, paymentStatus: "partially_paid" },
    })),
  };
  (window as { polivoPayments?: unknown }).polivoPayments = options.payments;
  (window as { polivoPrint?: unknown }).polivoPrint = {
    flushPendingOutcome: vi.fn(async () => ({ ok: true as const })),
    getConfig: vi.fn(async () => ({ ok: true as const, data: { printerName: "desk" } })),
    listAttempts: vi.fn(async () => ({ ok: true as const, data: { attempts: [] } })),
    print,
  };
  return { finalizeDraft, print };
}

function renderBill(canReceive = true): void {
  render(
    <BuyerBillPopup
      context={context}
      hostAvailable
      signedIn
      canCreate
      canEditDraft
      canFinalize
      canPrint
      canReceive={canReceive}
      canCorrect={false}
      canCancel={false}
      canManageParties={false}
      staffKey="staff-1"
      onUnsavedChange={() => undefined}
      onRegisterSaveClose={() => undefined}
      onRegisterEscapeEntry={() => undefined}
      onDraftMutated={() => undefined}
      onRequestClose={() => undefined}
    />,
  );
}

function paymentsBridge(order: string[]): {
  listObligations: ReturnType<typeof vi.fn>;
  preview: ReturnType<typeof vi.fn>;
  post: ReturnType<typeof vi.fn>;
} {
  const previewPayment = vi.fn(async () => {
    order.push("preview");
    return {
      ok: true as const,
      data: {
        partyKind: "trader",
        partyId: buyer.id,
        direction: "receive",
        method: "cash",
        amountMinor: 8_000,
        businessDate: workingDate,
        allocations: [
          {
            obligationKind: "trader_bill",
            targetId: "obl-target",
            appliedAmountMinor: 8_000,
            remainingAfterMinor: 192_000,
            label: "T-444444",
            farmerBillId: null,
          },
        ],
        previewFingerprint: "ab".repeat(32),
        blockingErrors: [],
      },
    };
  });
  const post = vi.fn(async () => {
    order.push("post");
    return { ok: true as const, data: { payment: { id: "pay-1" } } };
  });
  return {
    listObligations: vi.fn(async () => ({
      ok: true as const,
      data: {
        obligations: [
          {
            documentId: postedBill.id,
            targetId: "obl-target",
            obligationKind: "trader_bill",
            remainingMinor: 200_000,
          },
        ],
      },
    })),
    preview: previewPayment,
    post,
    setRecovery: vi.fn(async () => ({ ok: true as const, data: {} })),
    clearRecovery: vi.fn(async () => ({ ok: true as const, data: null })),
  };
}

describe("Amount received today on buyer bill confirm", () => {
  it("shows the amount field and Finish + Print with 0 does not call payments", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    const payments = paymentsBridge(order);
    installBridges({ order, payments });
    renderBill();

    await user.click(await screen.findByRole("button", { name: "Finish + Print" }));
    expect(await screen.findByLabelText("Amount received today")).toBeTruthy();
    expect(screen.getByText("Blank or 0 finishes the bill unpaid.")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Confirm Finish + Print" }));
    await waitFor(() => {
      expect(order).toEqual(["finalize", "print"]);
    });
    expect(payments.preview).not.toHaveBeenCalled();
    expect(payments.post).not.toHaveBeenCalled();
    expect(await screen.findByText("T-444444")).toBeTruthy();
  });

  it("finalizes, posts cash for this bill, then prints when an amount is entered", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    const payments = paymentsBridge(order);
    installBridges({ order, payments });
    renderBill();

    await user.click(await screen.findByRole("button", { name: "Finish + Print" }));
    await user.type(await screen.findByLabelText("Amount received today"), "80");
    await user.click(screen.getByRole("button", { name: "Confirm Finish + Print" }));

    await waitFor(() => {
      expect(order).toEqual(["finalize", "preview", "post", "print"]);
    });
    expect(payments.preview).toHaveBeenCalledWith(
      expect.objectContaining({
        partyKind: "trader",
        partyId: buyer.id,
        direction: "receive",
        method: "cash",
        amountMinor: 8_000,
        businessDate: workingDate,
        allocations: [
          {
            obligationKind: "trader_bill",
            targetId: "obl-target",
            appliedAmountMinor: 8_000,
          },
        ],
      }),
    );
    expect(payments.post).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "cash",
        amountMinor: 8_000,
        allocations: [
          expect.objectContaining({
            targetId: "obl-target",
            appliedAmountMinor: 8_000,
          }),
        ],
      }),
      expect.any(String),
    );
  });

  it("rejects an amount above the bill total before finalize", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    const payments = paymentsBridge(order);
    const { finalizeDraft } = installBridges({ order, payments });
    renderBill();

    await user.click(await screen.findByRole("button", { name: "Finish + Print" }));
    await user.type(await screen.findByLabelText("Amount received today"), "2000.01");
    expect(
      await screen.findByText(
        "Amount received today cannot be more than the bill total. Use Receive payment for extra money.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Confirm Finish + Print" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(finalizeDraft).not.toHaveBeenCalled();
    expect(payments.preview).not.toHaveBeenCalled();
  });

  it("keeps the amount field visible but disabled without payments.receive_trader", async () => {
    const user = userEvent.setup();
    const order: string[] = [];
    const payments = paymentsBridge(order);
    installBridges({ order, payments });
    renderBill(false);

    await user.click(await screen.findByRole("button", { name: "Finish + Print" }));
    const amount = await screen.findByLabelText("Amount received today");
    expect(amount).toHaveProperty("disabled", true);
    expect(screen.getByText(/Missing payments\.receive_trader/)).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Confirm Finish + Print" }));
    await waitFor(() => {
      expect(order).toEqual(["finalize", "print"]);
    });
    expect(payments.preview).not.toHaveBeenCalled();
  });
});
