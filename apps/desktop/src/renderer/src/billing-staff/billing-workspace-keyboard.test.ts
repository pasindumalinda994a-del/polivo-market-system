import { describe, expect, it } from "vitest";

import {
  nextWorkspaceSection,
  prevWorkspaceSection,
  resolveChromeArrowAction,
  resolveSectionStep,
  resolveShiftSectionAdvance,
  sectionFromFocusTarget,
  isEditableKeyboardTarget,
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
});
