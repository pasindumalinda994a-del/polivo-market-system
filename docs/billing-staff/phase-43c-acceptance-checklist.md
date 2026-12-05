# Phase 43C acceptance checklist

**Date:** 2026-12-02  
**Status:** Not accepted.

## Done in this implementation

- [x] Phase 43C marked in progress before the code change. Phase 43A and Phase 43B stay unaccepted.
- [x] Existing buyer and farmer services reused. Capability remains `parties.register_edit`.
- [x] Local migration 023 adds classification and a normalized reservation key without rewriting displayed codes.
- [x] Permanent create rejects a temporary-form code. Temporary create is a separate route and reuses the same row.
- [x] Default master lists stay permanent-only.
- [x] Suggestions and resolve are read-only and capability-gated.
- [x] Snapshot events stay version 1 and remain parseable without the new fields.
- [x] Cloud migration is additive and does not invent an event type. Live push was not run.
- [x] Temporary ids are rejected on sale, payment, farmer-bill, and opening writes.
- [x] F6 and F7 dialog content is the new details popup. Legacy panels and the cashier combobox stay.
- [x] Deactivate in the popup requires a reason and stores it on the audit event.
- [x] Statement control does not show balances in the details popup.
- [x] Targeted tests and typechecks recorded in [phase-43c-test-results.md](./phase-43c-test-results.md).

## Still open

- [ ] Phase 43A and Phase 43B acceptance, including Decisions 01–07 and live A/B checks.
- [ ] Electron click-through of F6 and F7 on a signed-in Billing Staff or owner session with the flag on.
- [ ] Promotion of a temporary row on the same id.
- [ ] Live LAN, host disconnect, and a second terminal seeing the same identity.
- [ ] Live push of `20261202190000_party_identity_classification.sql` to polivo-dev.
- [ ] Backup and restore drill that preserves classification and the reservation key.
- [ ] End-to-end temporary billing. That stays Phase 43E.
- [ ] Full `pnpm test:phase42` and `pnpm test:phase43` after this change.
- [ ] Performance bench for identity search.

Do not mark Phase 43C accepted while those items are open.
