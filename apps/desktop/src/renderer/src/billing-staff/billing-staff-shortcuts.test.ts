import { describe, expect, it, vi } from "vitest";

import {
  createBillingStaffShortcutListener,
  matchBillingStaffShortcut,
} from "./billing-staff-shortcuts";

describe("billing staff shortcuts", () => {
  it("matches F4–F10 and Escape only when no modifier or repeat is present", () => {
    expect(matchBillingStaffShortcut({ key: "F10" })).toBe("buyer_bill");
    expect(matchBillingStaffShortcut({ key: "F4" })).toBe("print_settings");
    expect(matchBillingStaffShortcut({ key: "Escape" })).toBe("close_layer");
    expect(matchBillingStaffShortcut({ key: "F5", ctrlKey: true })).toBeNull();
    expect(matchBillingStaffShortcut({ key: "F10", repeat: true })).toBeNull();
    expect(matchBillingStaffShortcut({ key: "n", ctrlKey: true })).toBeNull();
  });

  it("attaches one listener and unregisters it", () => {
    const calls: string[] = [];
    const listener = createBillingStaffShortcutListener((action) => {
      calls.push(action);
    });
    const target = {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    listener.attach(target);
    listener.attach(target);
    expect(target.addEventListener).toHaveBeenCalledTimes(1);
    const handler = target.addEventListener.mock.calls[0]?.[1] as (event: KeyboardEvent) => void;
    const first = { key: "F10", preventDefault: vi.fn() } as unknown as KeyboardEvent;
    handler(first);
    handler({ key: "F10", repeat: true, preventDefault: vi.fn() } as unknown as KeyboardEvent);
    expect(calls).toEqual(["buyer_bill"]);
    expect(first.preventDefault).toHaveBeenCalledTimes(1);
    listener.detach(target);
    expect(target.removeEventListener).toHaveBeenCalledWith("keydown", handler);
    expect(listener.attached).toBe(false);
  });
});
