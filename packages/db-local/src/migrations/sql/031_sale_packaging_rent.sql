-- Vegetable packaging rent and bag quantity on buyer bill drafts and finalized bills (owner-confirmed 2026-12-09).
-- Additive only. Stored in integer minor units (>= 0) and integer package_quantity (>= 1).
-- Packaging rent increases buyer payable (trader_pays_minor) only; farmer entitlement and stall
-- commission remain unchanged. sales.packaging_rent_minor and trader_bills.packaging_rent_minor
-- store the bill-level sum across lines.

ALTER TABLE sale_lines ADD COLUMN package_quantity INTEGER NOT NULL DEFAULT 1 CHECK (package_quantity >= 1);
ALTER TABLE sale_lines ADD COLUMN rent_per_package_minor INTEGER NOT NULL DEFAULT 0 CHECK (rent_per_package_minor >= 0);
ALTER TABLE sale_lines ADD COLUMN packaging_rent_minor INTEGER NOT NULL DEFAULT 0 CHECK (packaging_rent_minor >= 0);

ALTER TABLE sales ADD COLUMN packaging_rent_minor INTEGER NOT NULL DEFAULT 0 CHECK (packaging_rent_minor >= 0);

ALTER TABLE trader_bills ADD COLUMN packaging_rent_minor INTEGER NOT NULL DEFAULT 0 CHECK (packaging_rent_minor >= 0);
