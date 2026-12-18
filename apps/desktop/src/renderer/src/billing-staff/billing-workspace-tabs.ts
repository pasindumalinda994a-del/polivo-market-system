import type { PopupContext } from "./popup-controller";

export type BillDocumentKind = "buyer_bill" | "farmer_bill";

export type BillDocumentTab = {
  id: string;
  kind: BillDocumentKind;
  context: PopupContext;
  title: string;
  unsaved: boolean;
};

export type BillWorkspaceState = {
  tabs: BillDocumentTab[];
  activeTabId: string | null;
  guardMessage: string | null;
};

export const EMPTY_BILL_WORKSPACE: BillWorkspaceState = {
  tabs: [],
  activeTabId: null,
  guardMessage: null,
};

/** Stable document identity so reopening the same bill focuses an existing tab. */
export function billDocumentKey(
  kind: BillDocumentKind,
  context: Pick<
    PopupContext,
    "billId" | "draftId" | "saleLineId" | "partyId" | "returnLotId" | "saleType" | "paymentId"
  >,
): string | null {
  if (context.billId) {
    return `${kind}:bill:${context.billId}`;
  }
  if (context.draftId) {
    return `${kind}:draft:${context.draftId}`;
  }
  if (kind === "farmer_bill" && context.paymentId) {
    return `${kind}:advance:${context.paymentId}`;
  }
  if (kind === "farmer_bill" && context.saleLineId) {
    return `${kind}:line:${context.saleLineId}`;
  }
  if (context.saleType === "returned_stock_resale" && context.returnLotId) {
    return `${kind}:resale:${context.returnLotId}:${context.partyId ?? ""}`;
  }
  return null;
}

export function billTabTitle(
  kind: BillDocumentKind,
  context: Pick<
    PopupContext,
    | "billId"
    | "draftId"
    | "draftReference"
    | "partyId"
    | "partyShortCode"
    | "saleLineId"
    | "paymentId"
  >,
): string {
  const code = context.partyShortCode?.trim() || null;
  let documentLabel: string | null = null;
  if (context.draftReference) {
    documentLabel = context.draftReference;
  } else if (context.billId) {
    documentLabel = kind === "buyer_bill" ? "Buyer bill" : "Farmer bill";
  } else if (context.draftId) {
    documentLabel = "Draft";
  } else if (kind === "farmer_bill" && context.paymentId) {
    documentLabel = "Advance";
  } else if (kind === "farmer_bill" && context.saleLineId) {
    documentLabel = "Farmer bill";
  } else if (!code) {
    documentLabel = kind === "buyer_bill" ? "New buyer bill" : "New farmer bill";
  }

  if (code && documentLabel) {
    return `${code} · ${documentLabel}`;
  }
  if (code) {
    return code;
  }
  return documentLabel ?? (kind === "buyer_bill" ? "New buyer bill" : "New farmer bill");
}

let tabSeq = 0;

export function nextBillTabId(): string {
  tabSeq += 1;
  return `bill-tab-${tabSeq}`;
}

/** Reset id sequence in tests. */
export function resetBillTabIdSequence(): void {
  tabSeq = 0;
}

export function openBillDocument(
  state: BillWorkspaceState,
  input: {
    kind: BillDocumentKind;
    context: PopupContext;
    /** When true, always create a new tab even if a blank new-bill tab exists. */
    forceNew?: boolean;
  },
): BillWorkspaceState {
  const key = billDocumentKey(input.kind, input.context);
  if (key !== null) {
    const existing = state.tabs.find(
      (tab) => tab.kind === input.kind && billDocumentKey(tab.kind, tab.context) === key,
    );
    if (existing) {
      return {
        ...state,
        activeTabId: existing.id,
        guardMessage: null,
      };
    }
  }

  if (!input.forceNew && key === null) {
    const blank = state.tabs.find(
      (tab) =>
        tab.kind === input.kind &&
        billDocumentKey(tab.kind, tab.context) === null &&
        !tab.unsaved,
    );
    if (blank) {
      return {
        ...state,
        activeTabId: blank.id,
        guardMessage: null,
      };
    }
  }

  const id = nextBillTabId();
  const context: PopupContext = {
    ...input.context,
    // Unique per tab so React remounts stay stable when several blank bills are open.
    invokingControlId: `${input.context.invokingControlId}:${id}`,
  };
  const tab: BillDocumentTab = {
    id,
    kind: input.kind,
    context,
    title: billTabTitle(input.kind, context),
    unsaved: false,
  };
  return {
    tabs: [...state.tabs, tab],
    activeTabId: id,
    guardMessage: null,
  };
}

export function activateBillTab(state: BillWorkspaceState, tabId: string): BillWorkspaceState {
  if (!state.tabs.some((tab) => tab.id === tabId)) {
    return state;
  }
  return { ...state, activeTabId: tabId, guardMessage: null };
}

/** Wrap to the previous/next Open bills tab. No-op when empty or active id is unknown. */
export function stepBillTab(
  state: BillWorkspaceState,
  direction: "prev" | "next",
): BillWorkspaceState {
  if (state.tabs.length === 0) {
    return state;
  }
  const index = state.tabs.findIndex((tab) => tab.id === state.activeTabId);
  if (index < 0) {
    return activateBillTab(state, state.tabs[0]!.id);
  }
  if (state.tabs.length === 1) {
    return state;
  }
  const nextIndex =
    direction === "next"
      ? (index + 1) % state.tabs.length
      : (index + state.tabs.length - 1) % state.tabs.length;
  return activateBillTab(state, state.tabs[nextIndex]!.id);
}

export function setBillTabUnsaved(
  state: BillWorkspaceState,
  tabId: string,
  unsaved: boolean,
): BillWorkspaceState {
  return {
    ...state,
    tabs: state.tabs.map((tab) => (tab.id === tabId ? { ...tab, unsaved } : tab)),
  };
}

export function updateBillTabContext(
  state: BillWorkspaceState,
  tabId: string,
  patch: Partial<PopupContext> & { title?: string },
): BillWorkspaceState {
  return {
    ...state,
    tabs: state.tabs.map((tab) => {
      if (tab.id !== tabId) {
        return tab;
      }
      const context = { ...tab.context, ...patch };
      return {
        ...tab,
        context,
        title: patch.title ?? billTabTitle(tab.kind, context),
      };
    }),
  };
}

export function closeBillTab(
  state: BillWorkspaceState,
  tabId: string,
  options: { force?: boolean } = {},
): BillWorkspaceState {
  const tab = state.tabs.find((item) => item.id === tabId);
  if (!tab) {
    return state;
  }
  if (tab.unsaved && options.force !== true) {
    return {
      ...state,
      activeTabId: tabId,
      guardMessage: "Unsaved billing input is still open. Save or discard it before closing.",
    };
  }
  const tabs = state.tabs.filter((item) => item.id !== tabId);
  const activeTabId =
    state.activeTabId === tabId
      ? (tabs[tabs.length - 1]?.id ?? null)
      : state.activeTabId && tabs.some((item) => item.id === state.activeTabId)
        ? state.activeTabId
        : (tabs[tabs.length - 1]?.id ?? null);
  return { tabs, activeTabId, guardMessage: null };
}

export function activeBillTab(state: BillWorkspaceState): BillDocumentTab | null {
  if (state.activeTabId === null) {
    return null;
  }
  return state.tabs.find((tab) => tab.id === state.activeTabId) ?? null;
}
