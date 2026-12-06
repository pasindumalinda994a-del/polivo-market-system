# 0029 — Buyer Draft Reference Numbering

- Status: Accepted
- Date: 2026-12-06

## Context and source

Phase 43E persisted buyer drafts as Phase 22 `sales` rows with `status = 'draft'`. The only identifier was the `randomUUID()` primary key, and the renderer showed that 36-character value as the "Draft reference" in the F10 Layout B header, the finalize confirm summary, the dashboard "Unpaid / drafts" card, and the fallback popup context. The 43E guide (§9.1) required a stable, read-only draft reference that follows house conventions and must not reserve or consume a trader (`T-`) bill number; it gave `D-00001` as an example only. The 43F guide requires the posted bill to preserve the source draft reference.

Owner decision recorded in `docs/context/current-issues.md` (2026-12-06): the draft id is too long; drafts need a custom unique id in the same spirit as the bill number. Format approved by the owner the same day: `D-00001` (zero-padded five digits, counter starts at 1), stored on the finalized record but not displayed on the posted bill view.

## Decision

1. **Format.** A buyer draft reference is `D-` followed by the sequence value zero-padded to at least five digits (`D-00001`, `D-00042`, `D-100000`). The helpers are `formatDraftReference` / `parseDraftReference` / `isDraftReference` in `packages/domain/src/bill-numbers.ts`; the contract shape is `draftReferenceSchema` (`/^D-\d{5,}$/`) in `packages/contracts/src/financial.ts`.
2. **Counter.** One counter per stall in the new `draft_sequences` table (migration 028), seeded at **1**, never reset, never reused after abandon or rollback. Allocation uses the same guarded-update pattern as bill and payment sequences (`allocateNextDraftSequence`), never `MAX()+1`.
3. **When allocated.** Inside the `sale.draft.create` command transaction, before the sale row is inserted. Idempotent replay returns the stored draft and does not allocate again. Update, abandon, preview, and finalize never change the value. Replacement sale drafts created and finalized in one correction transaction (ADR 0016) do not receive a draft reference; they are never shown as drafts.
4. **Storage.** `sales.draft_reference TEXT NULL` with a partial unique index on `(stall_id, draft_reference)`. Finalization is in place, so the finalized sale keeps its source draft reference (43F "source draft reference"). Drafts created before migration 028 that were still open are backfilled in `created_at` order; finalized and cancelled rows stay `NULL`.
5. **Not an official document number.** The draft reference is display metadata. It is not a trader bill number, does not appear on the posted bill view or print, is not part of `financial-v2` sync payloads, and is excluded from the ADR 0026 recovery numbering proof (`billingBlockedForNumbering`). The trader `T-` number is still allocated only on finalize (ADR 0003).
6. **API identity unchanged.** The sale UUID remains the primary key and the `:id` in every `/sales/drafts/:id` route and IPC bridge call. `draftReference` is an additional nullable field on `saleDraftRecordSchema`, `saleDraftListItemSchema`, `salePreviewResponseSchema`, and the dashboard recent-line item. The dashboard open-row `draftReference` now carries the `D-` value and falls back to the sale id only for legacy rows.
7. **Display.** Layout B header and finalize confirm show the `D-` reference (or "Unsaved draft" before first save). Dashboard open rows show `KA D-00012`. Recent lines show `billNumber ?? draftReference ?? saleId`. The UUID is shown only as a fallback for pre-028 drafts.

## Reasoning

- Operators read and say short, stable references; the UUID was unreadable and not comparable to the `T-` / `F-` / `R-` / `P-` house convention.
- A dedicated `D-` prefix and separate counter keep the reference visibly distinct from financial document numbers, so it cannot be mistaken for or collide with a bill number (`HistoryDocumentsPopup` treats `/^[TF]-/` as bill numbers).
- Allocating inside the create transaction keeps the invariant "a saved draft always has a reference" without a reservation step, and gaps on rollback are acceptable for non-financial metadata.
- Keeping the UUID as the API key avoids route, concurrency, and sync changes and keeps the change additive.
- Excluding the counter from recovery numbering proof avoids blocking billing over display metadata; losing or re-seeding the draft counter after a restore would only risk a unique-index conflict, which the partial unique index surfaces instead of silently reusing a value.

## Consequences

- New migration `028_sale_draft_reference.sql`; run `db:migrate` on each stall host before starting the updated stall-service.
- `bill_sequences.bill_type` CHECK is unchanged; the draft counter lives in its own table.
- `docs/billing-staff/phase-43e-draft-persistence-and-concurrency.md` and `docs/operations/sales-and-buyer-billing.md` are updated to describe the id/reference split.
- Future return or lot numbering (43J/43K) remains undecided; this ADR does not create a general "D-" document class.

## Related

- [`0003-confirmed-financial-rules.md`](./0003-confirmed-financial-rules.md) (bill numbering)
- [`0017-cash-bank-payments-and-allocation.md`](./0017-cash-bank-payments-and-allocation.md) (payment references)
- [`0026-restore-and-host-replacement.md`](./0026-restore-and-host-replacement.md) (numbering recovery proof)
- [`../implementation/43E-buyer-draft-and-keyboard-first-bill-entry.md`](../implementation/43E-buyer-draft-and-keyboard-first-bill-entry.md) §9.1
- [`../implementation/43F-buyer-finalization-and-posted-bill-view.md`](../implementation/43F-buyer-finalization-and-posted-bill-view.md)
- [`../billing-staff/phase-43e-draft-persistence-and-concurrency.md`](../billing-staff/phase-43e-draft-persistence-and-concurrency.md)
- [`../context/current-issues.md`](../context/current-issues.md)
