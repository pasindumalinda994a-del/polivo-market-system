import { describe, expect, it, beforeEach } from "vitest";

import {
  EMPTY_BILL_WORKSPACE,
  activateBillTab,
  billDocumentKey,
  billTabTitle,
  closeBillTab,
  openBillDocument,
  resetBillTabIdSequence,
  setBillTabUnsaved,
  stepBillTab,
  updateBillTabContext,
} from "./billing-workspace-tabs";
import type { PopupContext } from "./popup-controller";

function ctx(partial: Partial<PopupContext> = {}): PopupContext {
  return {
    popupType: partial.popupType ?? "buyer_bill",
    mode: "existing",
    invokingControlId: "test",
    partyId: partial.partyId ?? null,
    partyShortCode: partial.partyShortCode ?? null,
    billId: partial.billId ?? null,
    draftId: partial.draftId ?? null,
    draftReference: partial.draftReference ?? null,
    saleId: partial.saleId ?? null,
    saleLineId: partial.saleLineId ?? null,
    workingDate: partial.workingDate ?? "2026-12-14",
  };
}

describe("billing-workspace-tabs", () => {
  beforeEach(() => {
    resetBillTabIdSequence();
  });

  it("opens a new tab and focuses an existing document by bill id", () => {
    const first = openBillDocument(EMPTY_BILL_WORKSPACE, {
      kind: "buyer_bill",
      context: ctx({ billId: "tb-1", draftReference: "T-1" }),
    });
    expect(first.tabs).toHaveLength(1);
    expect(first.activeTabId).toBe("bill-tab-1");
    expect(first.tabs[0]?.title).toBe("T-1");

    const second = openBillDocument(first, {
      kind: "buyer_bill",
      context: ctx({ billId: "tb-1" }),
    });
    expect(second.tabs).toHaveLength(1);
    expect(second.activeTabId).toBe("bill-tab-1");
  });

  it("formats Open bills titles with party short code when present", () => {
    expect(
      billTabTitle("buyer_bill", {
        billId: null,
        draftId: "d-1",
        draftReference: "D-00012",
        partyId: "buyer-ka",
        partyShortCode: "KA",
        saleLineId: null,
      }),
    ).toBe("KA · D-00012");
    expect(
      billTabTitle("buyer_bill", {
        billId: null,
        draftId: null,
        draftReference: null,
        partyId: "buyer-ka",
        partyShortCode: "KA",
        saleLineId: null,
      }),
    ).toBe("KA");
    expect(
      billTabTitle("buyer_bill", {
        billId: null,
        draftId: "d-1",
        draftReference: "D-00012",
        partyId: null,
        partyShortCode: null,
        saleLineId: null,
      }),
    ).toBe("D-00012");
    expect(
      billTabTitle("farmer_bill", {
        billId: "fb-1",
        draftId: null,
        draftReference: null,
        partyId: "farmer-fa",
        partyShortCode: "FA",
        saleLineId: null,
      }),
    ).toBe("FA · Farmer bill");
    expect(
      billTabTitle("buyer_bill", {
        billId: null,
        draftId: null,
        draftReference: null,
        partyId: null,
        partyShortCode: null,
        saleLineId: null,
      }),
    ).toBe("New buyer bill");

    let state = openBillDocument(EMPTY_BILL_WORKSPACE, {
      kind: "buyer_bill",
      context: ctx({ draftId: "d-1", draftReference: "D-00012", partyShortCode: "KA" }),
    });
    expect(state.tabs[0]?.title).toBe("KA · D-00012");
    state = updateBillTabContext(state, "bill-tab-1", { partyShortCode: null });
    expect(state.tabs[0]?.title).toBe("D-00012");
    state = updateBillTabContext(state, "bill-tab-1", {
      partyShortCode: "KA",
      draftId: null,
      draftReference: null,
    });
    expect(state.tabs[0]?.title).toBe("KA");
  });

  it("forceNew always creates another blank buyer tab", () => {
    const first = openBillDocument(EMPTY_BILL_WORKSPACE, {
      kind: "buyer_bill",
      context: ctx({ popupType: "buyer_bill" }),
      forceNew: true,
    });
    const second = openBillDocument(first, {
      kind: "buyer_bill",
      context: ctx({ popupType: "buyer_bill" }),
      forceNew: true,
    });
    expect(second.tabs).toHaveLength(2);
    expect(second.activeTabId).toBe("bill-tab-2");
  });

  it("blocks closing an unsaved tab until forced", () => {
    let state = openBillDocument(EMPTY_BILL_WORKSPACE, {
      kind: "farmer_bill",
      context: ctx({ popupType: "farmer_bill", billId: "fb-1" }),
    });
    state = setBillTabUnsaved(state, "bill-tab-1", true);
    const blocked = closeBillTab(state, "bill-tab-1");
    expect(blocked.tabs).toHaveLength(1);
    expect(blocked.guardMessage).toMatch(/Unsaved/);
    const closed = closeBillTab(blocked, "bill-tab-1", { force: true });
    expect(closed.tabs).toHaveLength(0);
    expect(closed.activeTabId).toBeNull();
  });

  it("activates another tab and derives document keys", () => {
    let state = openBillDocument(EMPTY_BILL_WORKSPACE, {
      kind: "buyer_bill",
      context: ctx({ draftId: "d-1", draftReference: "D-00001" }),
    });
    state = openBillDocument(state, {
      kind: "farmer_bill",
      context: ctx({ popupType: "farmer_bill", saleLineId: "line-1" }),
    });
    expect(billDocumentKey("buyer_bill", { draftId: "d-1", billId: null, saleLineId: null, partyId: null, returnLotId: null, saleType: null })).toBe(
      "buyer_bill:draft:d-1",
    );
    const activated = activateBillTab(state, "bill-tab-1");
    expect(activated.activeTabId).toBe("bill-tab-1");
  });

  it("steps Open bills tabs with wrap-around for next and prev", () => {
    let state = openBillDocument(EMPTY_BILL_WORKSPACE, {
      kind: "buyer_bill",
      context: ctx({ draftId: "d-1", draftReference: "D-00001" }),
      forceNew: true,
    });
    state = openBillDocument(state, {
      kind: "buyer_bill",
      context: ctx({ draftId: "d-2", draftReference: "D-00002" }),
      forceNew: true,
    });
    state = openBillDocument(state, {
      kind: "farmer_bill",
      context: ctx({ popupType: "farmer_bill", saleLineId: "line-1" }),
      forceNew: true,
    });
    expect(state.activeTabId).toBe("bill-tab-3");

    state = stepBillTab(state, "next");
    expect(state.activeTabId).toBe("bill-tab-1");
    state = stepBillTab(state, "next");
    expect(state.activeTabId).toBe("bill-tab-2");
    state = stepBillTab(state, "prev");
    expect(state.activeTabId).toBe("bill-tab-1");
    state = stepBillTab(state, "prev");
    expect(state.activeTabId).toBe("bill-tab-3");

    expect(stepBillTab(EMPTY_BILL_WORKSPACE, "next")).toBe(EMPTY_BILL_WORKSPACE);
  });
});
