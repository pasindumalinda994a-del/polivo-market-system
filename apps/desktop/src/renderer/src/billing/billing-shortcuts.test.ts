import { describe, expect, it } from "vitest";

import { BILLING_SHORTCUTS, matchBillingShortcut } from "./billing-shortcuts";

function keyEvent(partial: Partial<KeyboardEvent> & { key: string }): KeyboardEvent {
  return {
    key: partial.key,
    ctrlKey: partial.ctrlKey ?? false,
    metaKey: partial.metaKey ?? false,
    code: partial.code ?? "",
    isComposing: partial.isComposing ?? false,
  } as KeyboardEvent;
}

describe("matchBillingShortcut", () => {
  it("matches Ctrl+S for save and ignores composition", () => {
    expect(matchBillingShortcut(keyEvent({ key: "s", ctrlKey: true }))?.action).toBe("save");
    expect(
      matchBillingShortcut(keyEvent({ key: "s", ctrlKey: true, isComposing: true })),
    ).toBeNull();
  });

  it("matches Ctrl+Enter for finalize only via chord", () => {
    expect(matchBillingShortcut(keyEvent({ key: "Enter", ctrlKey: true }))?.action).toBe(
      "finalize",
    );
    expect(matchBillingShortcut(keyEvent({ key: "Enter" }))).toBeNull();
  });

  it("matches Escape to close panels", () => {
    expect(matchBillingShortcut(keyEvent({ key: "Escape" }))?.action).toBe("close_panel");
  });

  it("keeps the existing Ctrl billing map and does not add F4–F10", () => {
    expect(BILLING_SHORTCUTS.map((shortcut) => [shortcut.chord, shortcut.action])).toEqual([
      ["Ctrl+N", "new_bill"],
      ["Ctrl+B", "focus_buyer"],
      ["Ctrl+L", "add_line"],
      ["Ctrl+S", "save"],
      ["Ctrl+R", "review"],
      ["Ctrl+Enter", "finalize"],
      ["Ctrl+D", "open_draft_list"],
      ["Ctrl+/", "toggle_help"],
      ["Esc", "close_panel"],
    ]);
    expect(BILLING_SHORTCUTS.some((shortcut) => shortcut.keys.startsWith("f"))).toBe(false);
  });
});
