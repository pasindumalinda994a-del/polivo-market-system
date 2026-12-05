-- Phase 43J: source-linked physical returns foundation.
-- Minimal, extensible storage. Financial commit stays gated on Decisions 01/04/06/07.
-- Do not invent ledger, refund, or stock P/L posting rules in this migration.

-- Idempotent operation shell for future approved commits.
CREATE TABLE return_operations (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  client_operation_id TEXT NOT NULL,
  source_sale_line_id TEXT NOT NULL,
  return_mode TEXT NOT NULL CHECK (return_mode IN ('buyer', 'farmer')),
  status TEXT NOT NULL CHECK (status IN ('committed')),
  preview_fingerprint TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0 AND length(reason) <= 500),
  returned_weight_hundredths INTEGER NOT NULL CHECK (returned_weight_hundredths > 0),
  quantity_basis TEXT NOT NULL CHECK (quantity_basis IN ('billing_weight')),
  excess_settlement_choice TEXT CHECK (
    excess_settlement_choice IS NULL
    OR excess_settlement_choice IN ('refund_now', 'retain_credit')
  ),
  physical_goods_received INTEGER NOT NULL CHECK (physical_goods_received IN (0, 1)),
  loss_reason TEXT CHECK (loss_reason IS NULL OR (length(trim(loss_reason)) > 0 AND length(loss_reason) <= 500)),
  actor_staff_id TEXT NOT NULL,
  business_date TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  buyer_debt_reduction_minor INTEGER,
  excess_amount_minor INTEGER,
  immediate_refund_payment_id TEXT,
  buyer_credit_payment_id TEXT,
  farmer_adjustment_ref TEXT,
  commission_reduction_minor INTEGER,
  stall_loss_ref TEXT,
  return_lot_id TEXT,
  UNIQUE (stall_id, client_operation_id),
  UNIQUE (id, stall_id),
  CHECK (
    (excess_settlement_choice IS NULL AND (excess_amount_minor IS NULL OR excess_amount_minor = 0))
    OR (excess_settlement_choice IS NOT NULL AND excess_amount_minor IS NOT NULL AND excess_amount_minor > 0)
  )
);

CREATE INDEX idx_return_operations_stall_recorded
  ON return_operations (stall_id, recorded_at DESC);

CREATE INDEX idx_return_operations_stall_line
  ON return_operations (stall_id, source_sale_line_id);

-- Posted physical return event linked to the original sale line.
CREATE TABLE physical_returns (
  id TEXT PRIMARY KEY NOT NULL,
  stall_id TEXT NOT NULL,
  operation_id TEXT NOT NULL,
  source_sale_line_id TEXT NOT NULL,
  source_sale_id TEXT NOT NULL,
  trader_bill_id TEXT,
  farmer_bill_id TEXT,
  farmer_id TEXT,
  trader_id TEXT,
  vegetable_id TEXT NOT NULL,
  returned_weight_hundredths INTEGER NOT NULL CHECK (returned_weight_hundredths > 0),
  original_unit_price_per_kg_minor INTEGER NOT NULL CHECK (original_unit_price_per_kg_minor >= 0),
  original_commission_rate_per_kg_minor INTEGER NOT NULL CHECK (original_commission_rate_per_kg_minor >= 0),
  gross_return_value_minor INTEGER NOT NULL CHECK (gross_return_value_minor >= 0),
  commission_reduction_minor INTEGER NOT NULL CHECK (commission_reduction_minor >= 0),
  status TEXT NOT NULL CHECK (status IN ('committed')),
  created_at TEXT NOT NULL,
  UNIQUE (id, stall_id),
  FOREIGN KEY (operation_id, stall_id) REFERENCES return_operations (id, stall_id) ON DELETE RESTRICT
);

CREATE INDEX idx_physical_returns_stall_line
  ON physical_returns (stall_id, source_sale_line_id);

CREATE INDEX idx_physical_returns_stall_operation
  ON physical_returns (stall_id, operation_id);

CREATE INDEX idx_physical_returns_stall_sale
  ON physical_returns (stall_id, source_sale_id);

-- Traceable returned-stock lot. Cost basis stays undetermined until Decision 06.
-- Resale/disposal quantities are reserved for Phase 43K (always zero here).
CREATE TABLE return_lots (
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
  cost_basis_status TEXT NOT NULL CHECK (cost_basis_status IN ('undetermined')),
  business_date TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (id, stall_id),
  CHECK (
    available_weight_hundredths
      = received_weight_hundredths - resold_weight_hundredths - disposed_weight_hundredths
  ),
  CHECK (resold_weight_hundredths = 0),
  CHECK (disposed_weight_hundredths = 0),
  FOREIGN KEY (physical_return_id, stall_id) REFERENCES physical_returns (id, stall_id) ON DELETE RESTRICT,
  FOREIGN KEY (operation_id, stall_id) REFERENCES return_operations (id, stall_id) ON DELETE RESTRICT
);

CREATE INDEX idx_return_lots_stall_line
  ON return_lots (stall_id, source_sale_line_id);

CREATE INDEX idx_return_lots_stall_available
  ON return_lots (stall_id, available_weight_hundredths)
  WHERE available_weight_hundredths > 0;
