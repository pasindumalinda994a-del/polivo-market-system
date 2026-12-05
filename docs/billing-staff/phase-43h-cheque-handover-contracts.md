# Phase 43H — Cheque handover contracts

**Status:** Implemented locally. Not accepted.

## U17

Reuses Phase 27 / ADR 0018:

- Cheque fields: number (string, leading zeros), bank, cheque date, handover date, amount.
- Physical handover checkbox defaults **unchecked**.
- Posting requires `physicalHandoverConfirmed: true` and `payments.record_cheque` + `payments.pay_farmer`.
- Liability reduces only on confirmed handover. Not cash outflow. Not bank clearance.
- Buyer cheques remain rejected by the service.
