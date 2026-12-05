-- Phase 43L: daily expense operation shell.
-- Additive storage only. Financial commit stays gated on Decisions 01 and 07.
-- Do not invent ledger posting, expense categories, reversal rows, or sync events.

CREATE TABLE expense_operations (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  client_operation_id TEXT NOT NULL,
  working_date TEXT NOT NULL,
  description TEXT NOT NULL CHECK (length(trim(description)) > 0 AND length(description) <= 500),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'bank_transfer')),
  status TEXT NOT NULL CHECK (status IN ('committed')),
  actor_staff_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (stall_id, client_operation_id),
  UNIQUE (id, stall_id)
);

CREATE INDEX idx_expense_operations_stall_date
  ON expense_operations (stall_id, working_date DESC);
