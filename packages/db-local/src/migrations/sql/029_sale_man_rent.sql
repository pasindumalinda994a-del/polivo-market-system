-- Bill-level "man rent" deduction on buyer bills (owner-confirmed 2026-12-09).
-- Additive only. Stored in integer minor units (>= 0), defaulting to 0 for existing rows.
-- Reduces only the buyer bill total / buyer receivable; farmer entitlement and stall commission
-- remain unchanged.

ALTER TABLE sales ADD COLUMN man_rent_minor INTEGER NOT NULL DEFAULT 0 CHECK (man_rent_minor >= 0);

ALTER TABLE trader_bills ADD COLUMN man_rent_minor INTEGER NOT NULL DEFAULT 0 CHECK (man_rent_minor >= 0);
