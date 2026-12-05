/** Field order for Layout B line entry after buyer/farmer are set. */
export const BUYER_BILL_LINE_FIELDS = [
  "farmer",
  "vegetable",
  "package",
  "gross",
  "price",
  "quantity",
  "rent",
] as const;

export type BuyerBillLineField = (typeof BUYER_BILL_LINE_FIELDS)[number];

export type BuyerBillRecallMemory = {
  vegetableId: string | null;
  vegetableShortCode: string | null;
  vegetableDisplayName: string | null;
  packageTypeId: string | null;
  packageTypeShortCode: string | null;
  packageTypeDisplayName: string | null;
  unitPriceText: string | null;
  farmerId: string | null;
  farmerShortCode: string | null;
  farmerDisplayName: string | null;
};

export function emptyRecallMemory(): BuyerBillRecallMemory {
  return {
    vegetableId: null,
    vegetableShortCode: null,
    vegetableDisplayName: null,
    packageTypeId: null,
    packageTypeShortCode: null,
    packageTypeDisplayName: null,
    unitPriceText: null,
    farmerId: null,
    farmerShortCode: null,
    farmerDisplayName: null,
  };
}

/**
 * Blocks held/repeated Enter and overlapping submit operations.
 * Intentional identical lines remain allowed once the prior op settles.
 */
export class EnterSubmitGuard {
  private pending = false;
  private lastKeyTime = 0;
  private readonly debounceMs: number;

  constructor(debounceMs = 350) {
    this.debounceMs = debounceMs;
  }

  /** Returns false when the Enter should be ignored. */
  begin(options: { repeat: boolean; now?: number }): boolean {
    if (options.repeat || this.pending) {
      return false;
    }
    const now = options.now ?? Date.now();
    if (now - this.lastKeyTime < this.debounceMs) {
      return false;
    }
    this.lastKeyTime = now;
    this.pending = true;
    return true;
  }

  end(): void {
    this.pending = false;
  }

  get isPending(): boolean {
    return this.pending;
  }
}

export function nextLineField(current: BuyerBillLineField): BuyerBillLineField | "submit" {
  const index = BUYER_BILL_LINE_FIELDS.indexOf(current);
  if (index < 0 || index >= BUYER_BILL_LINE_FIELDS.length - 1) {
    return "submit";
  }
  return BUYER_BILL_LINE_FIELDS[index + 1]!;
}

export function isPlusRecallKey(key: string): boolean {
  return key === "+" || key === "=";
}
