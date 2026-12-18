import { describe, expect, it } from "vitest";

import {
  nextWorkspaceSection,
  prevWorkspaceSection,
  resolveBillStartFocus,
  resolveChromeArrowAction,
  resolveSectionStep,
  resolveShiftSectionAdvance,
  sectionFromFocusTarget,
  isBillAmountJumpKey,
  isEditableKeyboardTarget,
  shouldKeepExistingBillFocus,
  shouldSkipDelayedBillStartFocus,
} from "./billing-workspace-keyboard";

describe("billing-workspace-keyboard", () => {
  it("cycles sections forward and backward with wrap", () => {
    expect(nextWorkspaceSection("buyer")).toBe("workspace");
    expect(nextWorkspaceSection("workspace")).toBe("farmer");
    expect(nextWorkspaceSection("farmer")).toBe("buyer");
    expect(prevWorkspaceSection("buyer")).toBe("farmer");
    expect(prevWorkspaceSection("workspace")).toBe("buyer");
    expect(prevWorkspaceSection("farmer")).toBe("workspace");
    expect(resolveSectionStep("buyer", "next")).toBe("workspace");
    expect(resolveSectionStep("buyer", "prev")).toBe("farmer");
    expect(resolveShiftSectionAdvance("workspace")).toBe("farmer");
  });

  it("routes chrome arrows by section and skips editables", () => {
    expect(
      resolveChromeArrowAction({ key: "ArrowRight", section: "buyer", editable: false }),
    ).toEqual({ kind: "tab", direction: "next" });
    expect(
      resolveChromeArrowAction({ key: "ArrowLeft", section: "workspace", editable: false }),
    ).toEqual({ kind: "tab", direction: "prev" });
    expect(
      resolveChromeArrowAction({ key: "ArrowDown", section: "farmer", editable: false }),
    ).toEqual({ kind: "list", direction: "down" });
    expect(
      resolveChromeArrowAction({ key: "ArrowUp", section: "workspace", editable: false }),
    ).toEqual({ kind: "none" });
    expect(
      resolveChromeArrowAction({ key: "ArrowRight", section: "buyer", editable: true }),
    ).toEqual({ kind: "none" });
  });

  it("detects editable targets and data-section hosts", () => {
    const input = document.createElement("input");
    expect(isEditableKeyboardTarget(input)).toBe(true);
    const button = document.createElement("button");
    expect(isEditableKeyboardTarget(button)).toBe(false);

    const pane = document.createElement("aside");
    pane.dataset.section = "buyer";
    const child = document.createElement("button");
    pane.appendChild(child);
    document.body.appendChild(pane);
    expect(sectionFromFocusTarget(child)).toBe("buyer");
    pane.remove();
  });

  it("maps the six bill kinds to their start field", () => {
    expect(
      resolveBillStartFocus({
        kind: "buyer_bill",
        view: "draft",
        hasBuyer: false,
        outstandingMinor: null,
      }),
    ).toBe("buyer");
    expect(
      resolveBillStartFocus({
        kind: "buyer_bill",
        view: "draft",
        hasBuyer: true,
        outstandingMinor: null,
      }),
    ).toBe("farmer");
    expect(
      resolveBillStartFocus({
        kind: "buyer_bill",
        view: "posted",
        hasBuyer: true,
        outstandingMinor: 200_000,
      }),
    ).toBe("amount");
    expect(
      resolveBillStartFocus({
        kind: "buyer_bill",
        view: "posted",
        hasBuyer: true,
        outstandingMinor: 0,
        fullyPaid: true,
      }),
    ).toBe("close");
    expect(
      resolveBillStartFocus({
        kind: "farmer_bill",
        view: "preparation",
        hasFarmer: false,
        remainingMinor: null,
        fullyPaid: false,
      }),
    ).toBe("farmer");
    expect(
      resolveBillStartFocus({
        kind: "farmer_bill",
        view: "preparation",
        hasFarmer: true,
        remainingMinor: 190_000,
        fullyPaid: false,
      }),
    ).toBe("amount");
    expect(
      resolveBillStartFocus({
        kind: "farmer_bill",
        view: "issued",
        hasFarmer: true,
        remainingMinor: 190_000,
        fullyPaid: false,
      }),
    ).toBe("amount");
    expect(
      resolveBillStartFocus({
        kind: "farmer_bill",
        view: "issued",
        hasFarmer: true,
        remainingMinor: null,
        fullyPaid: false,
      }),
    ).toBe("none");
    expect(
      resolveBillStartFocus({
        kind: "farmer_bill",
        view: "advance",
        hasFarmer: true,
        remainingMinor: 190_000,
        fullyPaid: false,
      }),
    ).toBe("amount");
    expect(
      resolveBillStartFocus({
        kind: "farmer_bill",
        view: "issued",
        hasFarmer: true,
        remainingMinor: 0,
        fullyPaid: true,
      }),
    ).toBe("close");
  });

  it("treats F2 as the amount jump and keeps a clicked bill control", () => {
    expect(isBillAmountJumpKey({ key: "F2" })).toBe(true);
    expect(isBillAmountJumpKey({ key: "F2", ctrlKey: true })).toBe(false);
    expect(isBillAmountJumpKey({ key: "F10" })).toBe(false);

    const root = document.createElement("div");
    const input = document.createElement("input");
    root.appendChild(input);
    document.body.appendChild(root);
    expect(shouldKeepExistingBillFocus(root, input)).toBe(true);
    expect(shouldKeepExistingBillFocus(root, document.body)).toBe(false);
    expect(shouldSkipDelayedBillStartFocus(root, document.body)).toBe(false);
    const sideRow = document.createElement("button");
    document.body.appendChild(sideRow);
    expect(shouldSkipDelayedBillStartFocus(root, sideRow)).toBe(true);
    sideRow.remove();
    root.remove();
  });
});
