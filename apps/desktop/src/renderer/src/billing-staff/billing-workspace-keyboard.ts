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
