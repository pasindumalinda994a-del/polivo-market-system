export type BillingStaffShortcutAction =
  | "buyer_bill"
  | "farmer_bill"
  | "history"
  | "farmers"
  | "buyers"
  | "catalog"
  | "print_settings"
  | "close_layer";

export type BillingStaffKeyEvent = {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  repeat?: boolean;
  isComposing?: boolean;
};

const FUNCTION_KEYS: Record<string, BillingStaffShortcutAction> = {
  F10: "buyer_bill",
  F9: "farmer_bill",
  F8: "history",
  F7: "farmers",
  F6: "buyers",
  F5: "catalog",
  F4: "print_settings",
};

/**
 * Workspace-only matcher. Ctrl, Alt, meta, repeats, and composition are ignored
 * so the existing billing-shortcuts.ts map is not replaced.
 */
export function matchBillingStaffShortcut(
  event: BillingStaffKeyEvent,
): BillingStaffShortcutAction | null {
  if (event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) {
    return null;
  }
  if (event.key === "Escape") {
    return "close_layer";
  }
  return FUNCTION_KEYS[event.key] ?? null;
}

export type ShortcutTarget = {
  addEventListener: (type: "keydown", listener: (event: KeyboardEvent) => void) => void;
  removeEventListener: (type: "keydown", listener: (event: KeyboardEvent) => void) => void;
};

/**
 * Attaches one keydown listener. A second attach is ignored until detach.
 */
export function createBillingStaffShortcutListener(
  onAction: (action: BillingStaffShortcutAction, event: KeyboardEvent) => void,
): {
  attach: (target: ShortcutTarget) => void;
  detach: (target: ShortcutTarget) => void;
  readonly attached: boolean;
} {
  let attached = false;
  const listener = (event: KeyboardEvent) => {
    const action = matchBillingStaffShortcut(event);
    if (action === null) {
      return;
    }
    event.preventDefault();
    onAction(action, event);
  };
  return {
    get attached() {
      return attached;
    },
    attach(target) {
      if (attached) {
        return;
      }
      attached = true;
      target.addEventListener("keydown", listener);
    },
    detach(target) {
      if (!attached) {
        return;
      }
      attached = false;
      target.removeEventListener("keydown", listener);
    },
  };
}
