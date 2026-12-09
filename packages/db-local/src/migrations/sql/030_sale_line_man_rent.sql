-- Per-line "man rent" deduction on buyer bills (owner-confirmed 2026-12-09).
-- Additive only (preserves 029_sale_man_rent.sql). Stored in integer minor units (>= 0),
-- defaulting to 0 for existing rows. Reduces only the line's buyer payable (trader_pays_minor);
-- farmer entitlement and stall commission remain unchanged. sales.man_rent_minor and
-- trader_bills.man_rent_minor store the bill-level sum across lines.

ALTER TABLE sale_lines ADD COLUMN man_rent_minor INTEGER NOT NULL DEFAULT 0 CHECK (man_rent_minor >= 0);
