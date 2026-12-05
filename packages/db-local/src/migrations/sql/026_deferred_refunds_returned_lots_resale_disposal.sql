-- Phase 43K: deferred refunds, returned-lot resale/disposal foundation.
-- Additive storage only. Financial and stock mutation commits stay gated on
-- Decisions 01/04/06/07. Do not invent ledger, cost basis, or expense posting.

-- Resale draft linkage on sales (default remains normal buyer sale).
ALTER TABLE sales ADD COLUMN sale_type TEXT NOT NULL DEFAULT 'normal'
  CHECK (sale_type IN ('normal', 'returned_stock_resale'));
ALTER TABLE sales ADD COLUMN source_return_lot_id TEXT;

CREATE INDEX idx_sales_stall_sale_type
  ON sales (stall_id, sale_type, updated_at DESC);

CREATE INDEX idx_sales_stall_source_return_lot
  ON sales (stall_id, source_return_lot_id)
  WHERE source_return_lot_id IS NOT NULL;

-- Recreate return_lots without zero-only resale/disposal CHECKs; allow cost status labels.
CREATE TABLE return_lots_43k (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  physical_return_id TEXT NOT NULL,
  operation_id TEXT NOT NULL,
  source_sale_line_id TEXT NOT NULL,
  vegetable_id TEXT NOT NULL,
  farmer_id TEXT,
  trader_id TEXT,
  trader_bill_id TEXT,
  received_weight_hundredths INTEGER NOT NULL CHECK (received_weight_hundredths > 0),
  available_weight_hundredths INTEGER NOT NULL CHECK (available_weight_hundredths >= 0),
  resold_weight_hundredths INTEGER NOT NULL DEFAULT 0 CHECK (resold_weight_hundredths >= 0),
  disposed_weight_hundredths INTEGER NOT NULL DEFAULT 0 CHECK (disposed_weight_hundredths >= 0),
  cost_basis_status TEXT NOT NULL CHECK (
    cost_basis_status IN ('undetermined', 'approved', 'unresolved')
  ),
  business_date TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (id, stall_id),
  CHECK (
    available_weight_hundredths
      = received_weight_hundredths - resold_weight_hundredths - disposed_weight_hundredths
  ),
  FOREIGN KEY (physical_return_id, stall_id) REFERENCES physical_returns (id, stall_id) ON DELETE RESTRICT,
  FOREIGN KEY (operation_id, stall_id) REFERENCES return_operations (id, stall_id) ON DELETE RESTRICT
);

INSERT INTO return_lots_43k (
  id, stall_id, physical_return_id, operation_id, source_sale_line_id, vegetable_id,
  farmer_id, trader_id, trader_bill_id, received_weight_hundredths, available_weight_hundredths,
  resold_weight_hundredths, disposed_weight_hundredths, cost_basis_status, business_date, created_at
)
SELECT
  id, stall_id, physical_return_id, operation_id, source_sale_line_id, vegetable_id,
  farmer_id, trader_id, trader_bill_id, received_weight_hundredths, available_weight_hundredths,
  resold_weight_hundredths, disposed_weight_hundredths, cost_basis_status, business_date, created_at
FROM return_lots;

DROP TABLE return_lots;
ALTER TABLE return_lots_43k RENAME TO return_lots;

CREATE INDEX idx_return_lots_stall_line
  ON return_lots (stall_id, source_sale_line_id);

CREATE INDEX idx_return_lots_stall_available
  ON return_lots (stall_id, available_weight_hundredths)
  WHERE available_weight_hundredths > 0;

CREATE INDEX idx_return_lots_stall_vegetable
  ON return_lots (stall_id, vegetable_id, created_at DESC);

-- Open return credits created by approved retain-credit settlement (no rows until 43J commit unlocks).
CREATE TABLE return_credits (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  source_return_operation_id TEXT NOT NULL,
  source_sale_line_id TEXT NOT NULL,
  trader_id TEXT NOT NULL,
  trader_bill_id TEXT,
  original_credit_minor INTEGER NOT NULL CHECK (original_credit_minor > 0),
  applied_minor INTEGER NOT NULL DEFAULT 0 CHECK (applied_minor >= 0),
  refunded_minor INTEGER NOT NULL DEFAULT 0 CHECK (refunded_minor >= 0),
  available_credit_minor INTEGER NOT NULL CHECK (available_credit_minor >= 0),
  status TEXT NOT NULL CHECK (status IN ('open')),
  business_date TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (id, stall_id),
  UNIQUE (stall_id, source_return_operation_id),
  CHECK (
    available_credit_minor = original_credit_minor - applied_minor - refunded_minor
  ),
  FOREIGN KEY (source_return_operation_id, stall_id)
    REFERENCES return_operations (id, stall_id) ON DELETE RESTRICT
);

CREATE INDEX idx_return_credits_stall_trader
  ON return_credits (stall_id, trader_id, recorded_at DESC);

CREATE INDEX idx_return_credits_stall_available
  ON return_credits (stall_id, available_credit_minor)
  WHERE available_credit_minor > 0;

-- Deferred refund operation shell (committed rows only after Decision 07 unlock).
CREATE TABLE deferred_refund_operations (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  client_operation_id TEXT NOT NULL,
  credit_id TEXT NOT NULL,
  refund_amount_minor INTEGER NOT NULL CHECK (refund_amount_minor > 0),
  refund_method TEXT NOT NULL CHECK (refund_method IN ('cash')),
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0 AND length(reason) <= 500),
  preview_fingerprint TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('committed')),
  actor_staff_id TEXT NOT NULL,
  business_date TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  payment_id TEXT,
  UNIQUE (stall_id, client_operation_id),
  UNIQUE (id, stall_id),
  FOREIGN KEY (credit_id, stall_id) REFERENCES return_credits (id, stall_id) ON DELETE RESTRICT
);

CREATE INDEX idx_deferred_refund_ops_stall_recorded
  ON deferred_refund_operations (stall_id, recorded_at DESC);

CREATE INDEX idx_deferred_refund_ops_stall_credit
  ON deferred_refund_operations (stall_id, credit_id);

-- Credit consumption links (applications and refunds).
CREATE TABLE return_credit_consumptions (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  credit_id TEXT NOT NULL,
  consumption_kind TEXT NOT NULL CHECK (consumption_kind IN ('application', 'refund')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  deferred_refund_operation_id TEXT,
  payment_id TEXT,
  sale_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('committed')),
  recorded_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (id, stall_id),
  FOREIGN KEY (credit_id, stall_id) REFERENCES return_credits (id, stall_id) ON DELETE RESTRICT,
  FOREIGN KEY (deferred_refund_operation_id, stall_id)
    REFERENCES deferred_refund_operations (id, stall_id) ON DELETE RESTRICT
);

CREATE INDEX idx_return_credit_consumptions_stall_credit
  ON return_credit_consumptions (stall_id, credit_id, recorded_at DESC);

-- Returned-stock movements (resale decrement / disposal).
CREATE TABLE return_stock_movements (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  return_lot_id TEXT NOT NULL,
  movement_kind TEXT NOT NULL CHECK (movement_kind IN ('resale', 'disposal')),
  quantity_hundredths INTEGER NOT NULL CHECK (quantity_hundredths > 0),
  reason TEXT CHECK (reason IS NULL OR (length(trim(reason)) > 0 AND length(reason) <= 500)),
  resale_sale_id TEXT,
  disposal_operation_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('committed')),
  actor_staff_id TEXT NOT NULL,
  business_date TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (id, stall_id),
  FOREIGN KEY (return_lot_id, stall_id) REFERENCES return_lots (id, stall_id) ON DELETE RESTRICT
);

CREATE INDEX idx_return_stock_movements_stall_lot
  ON return_stock_movements (stall_id, return_lot_id, recorded_at DESC);

-- Disposal operation shell.
CREATE TABLE disposal_operations (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  client_operation_id TEXT NOT NULL,
  return_lot_id TEXT NOT NULL,
  disposal_quantity_hundredths INTEGER NOT NULL CHECK (disposal_quantity_hundredths > 0),
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0 AND length(reason) <= 500),
  preview_fingerprint TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('committed')),
  stock_movement_id TEXT,
  actor_staff_id TEXT NOT NULL,
  business_date TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (stall_id, client_operation_id),
  UNIQUE (id, stall_id),
  FOREIGN KEY (return_lot_id, stall_id) REFERENCES return_lots (id, stall_id) ON DELETE RESTRICT
);

CREATE INDEX idx_disposal_operations_stall_recorded
  ON disposal_operations (stall_id, recorded_at DESC);

CREATE INDEX idx_disposal_operations_stall_lot
  ON disposal_operations (stall_id, return_lot_id);
