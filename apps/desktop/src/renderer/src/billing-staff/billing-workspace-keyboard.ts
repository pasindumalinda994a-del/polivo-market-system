/** Visual left-to-right order of the three Billing Staff panes. */
export type WorkspaceSection = "buyer" | "workspace" | "farmer";

export const WORKSPACE_SECTION_ORDER: readonly WorkspaceSection[] = [
  "buyer",
  "workspace",
  "farmer",
] as const;

/** Advance one section forward (buyer → workspace → farmer → buyer). */
export function nextWorkspaceSection(current: WorkspaceSection): WorkspaceSection {
  const index = WORKSPACE_SECTION_ORDER.indexOf(current);
  if (index < 0) {
    return "workspace";
  }
  return WORKSPACE_SECTION_ORDER[(index + 1) % WORKSPACE_SECTION_ORDER.length]!;
}

/** Step one section backward (buyer → farmer → workspace → buyer). */
export function prevWorkspaceSection(current: WorkspaceSection): WorkspaceSection {
  const index = WORKSPACE_SECTION_ORDER.indexOf(current);
  if (index < 0) {
    return "workspace";
  }
  const length = WORKSPACE_SECTION_ORDER.length;
  return WORKSPACE_SECTION_ORDER[(index + length - 1) % length]!;
}

/**
 * Section chrome uses Ctrl+← / Ctrl+→ (not bare Shift — Windows Sticky Keys).
 * Bare Shift remains party-clear on Buyer/Farmer bills only.
 */
export function resolveSectionStep(
  current: WorkspaceSection,
  direction: "prev" | "next",
): WorkspaceSection {
  return direction === "next" ? nextWorkspaceSection(current) : prevWorkspaceSection(current);
}

/** @deprecated Prefer resolveSectionStep — kept as next-step alias for older call sites. */
export function resolveShiftSectionAdvance(current: WorkspaceSection): WorkspaceSection {
  return nextWorkspaceSection(current);
}

export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  return Boolean(target.isContentEditable);
}

export type ChromeArrowKind = "tab" | "list" | "none";

/**
 * What chrome ←/→/↑/↓ should do for the focused section (no Ctrl).
 * Editable targets never run chrome arrows (caret / combobox / search).
 */
export function resolveChromeArrowAction(input: {
  key: string;
  section: WorkspaceSection;
  editable: boolean;
}): { kind: ChromeArrowKind; direction?: "prev" | "next" | "up" | "down" } {
  if (input.editable) {
    return { kind: "none" };
  }
  if (input.key === "ArrowLeft" || input.key === "ArrowRight") {
    return {
      kind: "tab",
      direction: input.key === "ArrowLeft" ? "prev" : "next",
    };
  }
  if (input.key === "ArrowUp" || input.key === "ArrowDown") {
    if (input.section === "workspace") {
      return { kind: "none" };
    }
    return {
      kind: "list",
      direction: input.key === "ArrowUp" ? "up" : "down",
    };
  }
  return { kind: "none" };
}

export type BillStartFocusTarget = "buyer" | "farmer" | "amount" | "close" | "none";

export type BuyerBillStartFocusInput = {
  kind: "buyer_bill";
  view: "draft" | "posted" | "other";
  hasBuyer: boolean;
  outstandingMinor: number | null;
  fullyPaid?: boolean;
};

export type FarmerBillStartFocusInput = {
  kind: "farmer_bill";
  view: "preparation" | "issued" | "advance" | "other";
  hasFarmer: boolean;
  remainingMinor: number | null;
  fullyPaid: boolean;
};

export type BillStartFocusInput = BuyerBillStartFocusInput | FarmerBillStartFocusInput;

/** Start field when a middle bill tab opens or is switched back into. */
export function resolveBillStartFocus(input: BillStartFocusInput): BillStartFocusTarget {
  if (input.kind === "buyer_bill") {
    if (input.view === "draft") {
      return input.hasBuyer ? "farmer" : "buyer";
    }
    if (input.view === "posted") {
      if (input.fullyPaid || input.outstandingMinor === 0) {
        return "close";
      }
      return input.outstandingMinor !== null && input.outstandingMinor > 0 ? "amount" : "close";
    }
    return "none";
  }
  if (input.view === "preparation") {
    return input.hasFarmer ? "amount" : "farmer";
  }
  if (input.view === "advance") {
    return "amount";
  }
  if (input.view === "issued") {
    if (input.fullyPaid) {
      return "close";
    }
    if (input.remainingMinor === null) {
      return "none";
    }
    return input.remainingMinor > 0 ? "amount" : "close";
  }
  return "none";
}

export function isBillAmountJumpKey(event: {
  key: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  repeat?: boolean;
  isComposing?: boolean;
}): boolean {
  return (
    event.key === "F2" &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.metaKey &&
    !event.repeat &&
    !event.isComposing
  );
}

/** Hidden Open bills stay mounted; only the visible bill may take F2 or start focus. */
export function isBillSurfaceActive(root: HTMLElement | null): boolean {
  if (!root) {
    return false;
  }
  return root.closest("[hidden]") === null;
}

export function isBillingOverlayOpen(): boolean {
  return document.querySelector("[role='dialog']") !== null;
}

/** Keep a mouse click on a bill control when a delayed start-focus runs. */
export function shouldKeepExistingBillFocus(
  root: HTMLElement | null,
  active: Element | null,
): boolean {
  if (!(active instanceof HTMLElement) || !root || !root.contains(active)) {
    return false;
  }
  const tag = active.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    tag === "BUTTON" ||
    Boolean(active.isContentEditable)
  );
}

/** Delayed start focus must not pull the operator back from a side list or chrome. */
export function shouldSkipDelayedBillStartFocus(
  root: HTMLElement | null,
  active: Element | null,
): boolean {
  if (shouldKeepExistingBillFocus(root, active)) {
    return true;
  }
  if (!(active instanceof HTMLElement) || !root) {
    return false;
  }
  if (active === document.body || active === document.documentElement) {
    return false;
  }
  return !root.contains(active);
}

export function focusEnabledControl(control: HTMLElement | null | undefined): boolean {
  if (!control) {
    return false;
  }
  if (control instanceof HTMLButtonElement && control.disabled) {
    return false;
  }
  if (control instanceof HTMLInputElement && control.disabled) {
    return false;
  }
  control.focus();
  return document.activeElement === control;
}

/** Read `data-section` from the nearest ancestor of the focused node. */
export function sectionFromFocusTarget(target: EventTarget | null): WorkspaceSection | null {
  if (!(target instanceof Element)) {
    return null;
  }
  const host = target.closest("[data-section]");
  if (!(host instanceof HTMLElement)) {
    return null;
  }
  const value = host.dataset.section;
  if (value === "buyer" || value === "workspace" || value === "farmer") {
    return value;
  }
  return null;
}
