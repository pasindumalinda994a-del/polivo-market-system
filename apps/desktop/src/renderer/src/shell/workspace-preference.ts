import type { DesktopWorkspace } from "./resolve-desktop-screen";

/** Per-device, non-sensitive. Only the owner's choice is stored; other roles have one workspace. */
const STORAGE_KEY = "polivo.desktop.ownerWorkspace";

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readOwnerWorkspacePreference(): DesktopWorkspace | null {
  const value = storage()?.getItem(STORAGE_KEY) ?? null;
  return value === "billing" || value === "cashier" ? value : null;
}

export function writeOwnerWorkspacePreference(workspace: DesktopWorkspace): void {
  try {
    storage()?.setItem(STORAGE_KEY, workspace);
  } catch {
    // Preference is a convenience; ignore quota or privacy-mode failures.
  }
}
