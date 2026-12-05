# Financial reference scenarios (Phase 42)

Independent expected values for Polivo financial tests. Arithmetic is defined in
`tests/financial-oracle/` and **must not** call production `calculateCommission` /
`calculateSaleBillWithPolicy` as the sole expected-value source.

Sources: ADR [0003](../decisions/0003-confirmed-financial-rules.md),
[0005](../decisions/0005-commission-configuration-v1.md),
[0014](../decisions/0014-party-subledger-and-opening-balances.md)–[0018](../decisions/0018-farmer-cheque-handover-settlement.md).

## Precision

| Quantity | Representation |
| -------- | -------------- |
| Money | Integer paisa (`Rs 1.00` → `100`) |
| Weight | Integer hundredths kg (`25.50 kg` → `2550`) |
| Rounding | Half-up on `pricePerKgMinor × weightHundredths / 100` at the **line** stage |
| Bill totals | Sum of rounded line amounts (no final whole-rupee round) |

## Commission bands (ADR defaults)

| Selling price / kg | Rate / kg | Paisa bounds (price) | Rate paisa/kg |
| ------------------ | --------- | -------------------- | ------------- |
| Below Rs 200 | Rs 5 | `0`–`19_999` | `500` |
| Rs 200–400 inclusive | Rs 15 | `20_000`–`40_000` | `1_500` |
| Above Rs 400 | Rs 50 | `40_001`+ | `5_000` |

Policy changes apply to **new** sales only. Finalized lines keep snapshotted rate/amount.

## Recognition timing

| Event | Financial effect |
| ----- | ---------------- |
| Sale finalize | Trader receivable += sale; farmer payable += sale − commission |
| Farmer bill issue | Document/grouping only — **no** second ledger obligation |
| Payment post | One money movement; allocations do not post again |
| Farmer cheque | Settles at recorded physical handover (leading zeros preserved) |
| Opening post | Opening movement; not current-period sales |
| Payment / sale reversal | Linked full reverse; effects applied once |

## Hand-calculated examples

### 100.00 kg @ Rs 250.00/kg (mid band)

| Party | Rs | Paisa |
| ----- | -- | ----- |
| Trader pays | 25,000.00 | `2_500_000` |
| Commission | 1,500.00 | `150_000` |
| Farmer receives | 23,500.00 | `2_350_000` |

### Band edges (rate paisa/kg)

- Price `19_999` → `500`
- Price `20_000` → `1_500`
- Price `40_000` → `1_500`
- Price `40_001` → `5_000`

### Half-up

- `350` paisa/kg × `1` hundredth kg → `4` paisa
- `349` paisa/kg × `1` hundredth kg → `3` paisa

### High band

- Rs 400.01/kg × 25.50 kg commission → `127_500` paisa

### Weight entry (Phase 42 guide)

- `32.00 + 28.50 + 19.25` = `79.75` kg (`7975` hundredths)
- Replace `28.50` with `30.00` → `81.25` kg (`8125`)
- Remove `19.25` → `62.00` kg (`6200`)

### Cheque number

- `"001234"` must remain `"001234"` (leading zeros preserved)

## Blocked / not applicable expectations

| Topic | Status |
| ----- | ------ |
| Trader / buyer cheques | ADR 0006 **Proposed** only — do not expect settlement |
| Sale backdating / stall timezone | Open question — use client `YYYY-MM-DD` / server UTC default |
| Farmer transport/packaging **money** deductions on finalize | Domain helpers exist; not wired in stall-service finalize — mark E2E N/A |

## Allocation

- Commit uses **explicit** reviewed amounts (ADR 0017).
- Oldest-unpaid is proposal-only.
- Unapplied remainder = credit/advance; later allocate without a second money movement.
- Over-allocation is rejected.
