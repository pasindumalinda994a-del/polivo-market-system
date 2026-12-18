import type { BillingStaffShortcutAction } from "./billing-staff-shortcuts";

export type BillingStaffPopupType =
  | "buyer_bill"
  | "farmer_bill"
  | "history"
  | "farmers"
  | "buyers"
  | "catalog"
  | "print_settings"
  | "returns"
  | "reports"
  /** Owner-only staff administration (ADR 0028). Opened from the account menu, never a shortcut. */
  | "staff_admin";

export type PopupLayerKind = "primary" | "inline" | "suggestion";

export type PopupLifecycle =
  | "closed"
  | "opening"
  | "loading"
  | "ready"
  | "closing"
  | "unavailable"
  | "forbidden"
  | "error"
  | "stale";

export type PopupMode = "unavailable" | "forbidden" | "existing";

export type PopupContext = {
  popupType: BillingStaffPopupType;
  mode: PopupMode;
  invokingControlId: string;
  partyId: string | null;
  /** Buyer or farmer short code for Open bills tab labels; optional until party is known. */
  partyShortCode?: string | null;
  billId: string | null;
  draftId: string | null;
  /** Human-readable draft reference (ADR 0029) for immediate header display; `draftId` stays the API key. */
  draftReference: string | null;
  saleId: string | null;
  saleLineId: string | null;
  /** Unapplied farmer payment opened from the Advance list. */
  paymentId?: string | null;
  workingDate: string | null;
  /** Phase 43K returned-stock resale draft context (Layout B). */
  saleType?: "normal" | "returned_stock_resale" | null;
  returnLotId?: string | null;
  resaleQuantityHundredths?: number | null;
  resaleUnitPricePerKgMinor?: number | null;
  /** Phase 43L Layout Q preset. Report totals stay unloaded until Apply. */
  reportType?: string | null;
  statementPartyKind?: "farmer" | "trader" | null;
};

export type PopupState = {
  lifecycle: PopupLifecycle;
  context: PopupContext | null;
  layers: PopupLayerKind[];
  guardMessage: string | null;
};

export const CLOSED_POPUP: PopupState = {
  lifecycle: "closed",
  context: null,
  layers: [],
  guardMessage: null,
};

const SETTINGS_CAPABILITIES = [
  "documents.print",
  "commission.manage",
  "sync.view",
  "settings.manage",
  "backups.view",
  "monitoring.view",
] as const;

const BUYER_BILL_CAPABILITIES = ["bills.create", "bills.edit_draft", "bills.finalize"] as const;
const FARMER_BILL_CAPABILITIES = ["bills.create", "bills.edit_draft", "bills.finalize"] as const;
const RETURNS_CAPABILITIES = ["bills.create", "bills.edit_draft", "bills.finalize"] as const;

export function destinationMode(
  popupType: BillingStaffPopupType,
  capabilities: readonly string[],
  options: { isLocalOwner?: boolean } = {},
): PopupMode {
  if (popupType === "staff_admin") {
    // Owner-only; the panel itself relies on owner admin actions, not a capability grant.
    return options.isLocalOwner === true ? "existing" : "forbidden";
  }
  const allowed =
    popupType === "buyer_bill"
      ? BUYER_BILL_CAPABILITIES.some((capability) => capabilities.includes(capability))
      : popupType === "farmer_bill"
        ? FARMER_BILL_CAPABILITIES.some((capability) => capabilities.includes(capability))
        : popupType === "history"
          ? capabilities.some((capability) =>
              [
                "bills.create",
                "bills.edit_draft",
                "bills.finalize",
                "bills.correct_finalized",
                "bills.cancel_finalized",
              ].includes(capability),
            )
          : popupType === "returns"
            ? RETURNS_CAPABILITIES.some((capability) => capabilities.includes(capability))
            : popupType === "farmers" || popupType === "buyers"
              ? capabilities.includes("parties.register_edit")
              : popupType === "catalog"
                ? capabilities.includes("catalog.manage")
                : popupType === "print_settings"
                  ? SETTINGS_CAPABILITIES.some((capability) => capabilities.includes(capability))
                  : popupType === "reports"
                    ? capabilities.includes("reports.view_financial") ||
                      capabilities.includes("accounts.view")
                    : false;
  return allowed ? "existing" : "forbidden";
}

function lifecycleFor(mode: PopupMode): PopupLifecycle {
  if (mode === "unavailable") {
    return "unavailable";
  }
  if (mode === "forbidden") {
    return "forbidden";
  }
  return "opening";
}

export function openPopup(state: PopupState, context: PopupContext): PopupState {
  if (state.lifecycle !== "closed") {
    return state;
  }
  return {
    lifecycle: lifecycleFor(context.mode),
    context,
    layers: ["primary"],
    guardMessage: null,
  };
}

export function markPopupReady(state: PopupState): PopupState {
  if (state.lifecycle !== "opening" && state.lifecycle !== "loading") {
    return state;
  }
  return { ...state, lifecycle: "ready", guardMessage: null };
}

export function markPopupLoading(state: PopupState): PopupState {
  if (state.lifecycle !== "opening") {
    return state;
  }
  return { ...state, lifecycle: "loading" };
}

export function markPopupStale(state: PopupState): PopupState {
  if (state.lifecycle === "closed" || state.lifecycle === "closing") {
    return state;
  }
  return { ...state, lifecycle: "stale" };
}

export function pushPopupLayer(
  state: PopupState,
  layer: Exclude<PopupLayerKind, "primary">,
): PopupState {
  if (state.lifecycle === "closed" || state.layers.length === 0) {
    return state;
  }
  return { ...state, layers: [...state.layers, layer] };
}

/**
 * Close the deepest layer. Unsaved financial input blocks closing the primary popup.
 */
export function closeDeepestLayer(state: PopupState, unsaved: boolean): PopupState {
  if (state.lifecycle === "closed" || state.layers.length === 0) {
    return state;
  }
  const deepest = state.layers[state.layers.length - 1];
  if (deepest !== "primary") {
    return { ...state, layers: state.layers.slice(0, -1), guardMessage: null };
  }
  if (unsaved) {
    return {
      ...state,
      guardMessage: "Unsaved billing input is still open. Save or discard it before closing.",
    };
  }
  return CLOSED_POPUP;
}

export function finishPopupClose(state: PopupState): PopupState {
  if (state.lifecycle !== "closing") {
    return state;
  }
  return CLOSED_POPUP;
}

/** Overlay destinations only. Buyer/farmer bills open as workspace tabs (not this shell). */
const SHORTCUT_POPUP: Partial<Record<BillingStaffShortcutAction, BillingStaffPopupType>> = {
  history: "history",
  farmers: "farmers",
  buyers: "buyers",
  catalog: "catalog",
  print_settings: "print_settings",
};

export function applyBillingStaffShortcut(
  state: PopupState,
  action: BillingStaffShortcutAction,
  input: {
    capabilities: readonly string[];
    invokingControlId: string;
    unsaved: boolean;
    context?: Partial<PopupContext>;
  },
): PopupState {
  if (action === "close_layer") {
    return closeDeepestLayer(state, input.unsaved);
  }
  // F9/F10 are handled by the billing workspace tab host, not the overlay shell.
  if (action === "buyer_bill" || action === "farmer_bill") {
    return state;
  }
  const popupType = SHORTCUT_POPUP[action];
  if (popupType === undefined) {
    return state;
  }
  if (state.lifecycle !== "closed") {
    return state;
  }
  const mode = destinationMode(popupType, input.capabilities);
  return openPopup(state, {
    popupType,
    mode,
    invokingControlId: input.invokingControlId,
    partyId: input.context?.partyId ?? null,
    partyShortCode: input.context?.partyShortCode ?? null,
    billId: input.context?.billId ?? null,
    draftId: input.context?.draftId ?? null,
    draftReference: input.context?.draftReference ?? null,
    saleId: input.context?.saleId ?? null,
    saleLineId: input.context?.saleLineId ?? null,
    workingDate: input.context?.workingDate ?? null,
    saleType: input.context?.saleType ?? null,
    returnLotId: input.context?.returnLotId ?? null,
    resaleQuantityHundredths: input.context?.resaleQuantityHundredths ?? null,
    resaleUnitPricePerKgMinor: input.context?.resaleUnitPricePerKgMinor ?? null,
  });
}
