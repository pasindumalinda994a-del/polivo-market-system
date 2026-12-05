const SETTLEMENT_LABELS = {
  fully_paid: "Fully Paid",
  partially_paid: "Partially Paid",
  unpaid: "Unpaid",
  draft: "Draft",
  unissued_entitlement: "Unissued Entitlement",
} as const;

export function settlementLabel(label: keyof typeof SETTLEMENT_LABELS): string {
  return SETTLEMENT_LABELS[label];
}

/** Format service-supplied paisa. Does not calculate a balance. */
export function formatDashboardMoney(minor: number): string {
  const negative = minor < 0;
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const grouped = new Intl.NumberFormat("en-US").format(whole);
  const body = frac === 0 ? grouped : `${grouped}.${String(frac).padStart(2, "0")}`;
  return `${negative ? "-" : ""}Rs.${body}`;
}

export function formatRecordedAt(value: string | null): string {
  if (value === null) {
    return "";
  }
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) {
    return value;
  }
  return new Intl.DateTimeFormat("en-LK", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "UTC",
  }).format(new Date(parsed));
}
