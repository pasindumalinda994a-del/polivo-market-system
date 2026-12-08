/**
 * Pure helpers for vegetable × package rule editor / F10 visibility.
 * Association edge is vegetable_package_rules (no separate join table).
 */

export type RuleDraftFields = { deduction: string; rent: string };

/** Build drafts only from the loaded vegetable's rules — never merge prior vegetable drafts. */
export function buildRuleDraftsFromRules(
  rules: readonly {
    packageTypeId: string;
    deductionWeightHundredths: number;
    rentPerPackageMinor: number;
    isActive?: boolean;
  }[],
  format: {
    weight: (hundredths: number) => string;
    money: (minor: number) => string;
  },
): Record<string, RuleDraftFields> {
  const drafts: Record<string, RuleDraftFields> = {};
  for (const rule of rules) {
    if (rule.isActive === false) {
      continue;
    }
    drafts[rule.packageTypeId] = {
      deduction: format.weight(rule.deductionWeightHundredths),
      rent: format.money(rule.rentPerPackageMinor),
    };
  }
  return drafts;
}

/** Packaging-side drafts keyed by vegetable id — replace on package change, do not merge. */
export function buildVegetableRuleDraftsFromRules(
  rules: readonly {
    vegetableId: string;
    deductionWeightHundredths: number;
    rentPerPackageMinor: number;
    isActive?: boolean;
  }[],
  format: {
    weight: (hundredths: number) => string;
    money: (minor: number) => string;
  },
): Record<string, RuleDraftFields> {
  const drafts: Record<string, RuleDraftFields> = {};
  for (const rule of rules) {
    if (rule.isActive === false) {
      continue;
    }
    drafts[rule.vegetableId] = {
      deduction: format.weight(rule.deductionWeightHundredths),
      rent: format.money(rule.rentPerPackageMinor),
    };
  }
  return drafts;
}

function activeLinkIds(
  rules: readonly { packageTypeId?: string; vegetableId?: string; isActive?: boolean }[],
  key: "packageTypeId" | "vegetableId",
): Set<string> {
  const configured = new Set<string>();
  for (const rule of rules) {
    if (rule.isActive === false) {
      continue;
    }
    const id = rule[key];
    if (typeof id === "string") {
      configured.add(id);
    }
  }
  return configured;
}

/** Saved/configured packages first, then Missing — still includes every package type. */
export function sortPackageTypesByRuleStatus<T extends { id: string }>(
  packageTypes: readonly T[],
  rules: readonly { packageTypeId: string; isActive?: boolean }[],
): T[] {
  const configured = activeLinkIds(rules, "packageTypeId");
  return [...packageTypes].sort((left, right) => {
    const leftSaved = configured.has(left.id) ? 0 : 1;
    const rightSaved = configured.has(right.id) ? 0 : 1;
    return leftSaved - rightSaved;
  });
}

/** Saved/configured vegetables first for Packaging-side matrix. */
export function sortVegetablesByRuleStatus<T extends { id: string }>(
  vegetables: readonly T[],
  rules: readonly { vegetableId: string; isActive?: boolean }[],
): T[] {
  const configured = activeLinkIds(rules, "vegetableId");
  return [...vegetables].sort((left, right) => {
    const leftSaved = configured.has(left.id) ? 0 : 1;
    const rightSaved = configured.has(right.id) ? 0 : 1;
    return leftSaved - rightSaved;
  });
}

export function configuredPackageRuleCount(
  packageTypeCount: number,
  rules: readonly { packageTypeId: string; isActive?: boolean }[],
): { configured: number; total: number } {
  return { configured: activeLinkIds(rules, "packageTypeId").size, total: packageTypeCount };
}

export function configuredVegetableRuleCount(
  vegetableCount: number,
  rules: readonly { vegetableId: string; isActive?: boolean }[],
): { configured: number; total: number } {
  return { configured: activeLinkIds(rules, "vegetableId").size, total: vegetableCount };
}

/**
 * Peers that already have an active rule (for assign tables).
 * `linkKey` is packageTypeId on Vegetables, vegetableId on Packaging.
 */
export function configuredPeers<T extends { id: string }>(
  peers: readonly T[],
  rules: readonly { packageTypeId?: string; vegetableId?: string; isActive?: boolean }[],
  linkKey: "packageTypeId" | "vegetableId",
): T[] {
  const configured = activeLinkIds(rules, linkKey);
  return peers.filter((peer) => configured.has(peer.id));
}

/**
 * Peers with no active rule — candidates for the Add package / Add vegetable control.
 * `extraIds` are draft rows already staged in the UI (pending first Save).
 */
export function peersWithoutActiveRule<T extends { id: string }>(
  peers: readonly T[],
  rules: readonly { packageTypeId?: string; vegetableId?: string; isActive?: boolean }[],
  linkKey: "packageTypeId" | "vegetableId",
  extraIds: readonly string[] = [],
): T[] {
  const configured = activeLinkIds(rules, linkKey);
  const staged = new Set(extraIds);
  return peers.filter((peer) => !configured.has(peer.id) && !staged.has(peer.id));
}

/** One-line F10 hint after vegetable select, e.g. "Packages with rules: bg1, bx1". */
export function formatPackagesWithRulesLabel(
  packages: readonly { shortCode: string }[],
): string | null {
  if (packages.length === 0) {
    return null;
  }
  const codes = packages.map((item) => item.shortCode).filter((code) => code.trim().length > 0);
  if (codes.length === 0) {
    return null;
  }
  return `Packages with rules: ${codes.join(", ")}`;
}
