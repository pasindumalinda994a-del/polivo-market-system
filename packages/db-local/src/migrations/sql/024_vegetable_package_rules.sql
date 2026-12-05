-- Phase 43D: vegetable-specific packaging deduction and rent.
-- Additive only. Existing vegetables, package types, and sale lines are unchanged.
-- A missing rule stays missing. Zero deduction or zero rent is stored only when staff save it.
-- These rows are configuration. They do not post sales or rewrite historical bills.

CREATE TABLE vegetable_package_rules (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  vegetable_id TEXT NOT NULL,
  package_type_id TEXT NOT NULL,
  deduction_weight_hundredths INTEGER NOT NULL CHECK (deduction_weight_hundredths >= 0),
  rent_per_package_minor INTEGER NOT NULL CHECK (rent_per_package_minor >= 0),
  is_active INTEGER NOT NULL CHECK (is_active IN (0, 1)),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (stall_id, vegetable_id, package_type_id),
  UNIQUE (id, stall_id),
  FOREIGN KEY (vegetable_id, stall_id) REFERENCES vegetables (id, stall_id) ON DELETE RESTRICT,
  FOREIGN KEY (package_type_id, stall_id) REFERENCES package_types (id, stall_id) ON DELETE RESTRICT
);

CREATE INDEX idx_vegetable_package_rules_stall_vegetable
  ON vegetable_package_rules (stall_id, vegetable_id, is_active);
