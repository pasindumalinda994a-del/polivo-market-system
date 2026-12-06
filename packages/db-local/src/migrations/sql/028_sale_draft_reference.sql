-- Phase 43E follow-up (ADR 0029): human-readable buyer draft reference.
-- Additive only. The sale UUID stays the primary key and API identifier.
-- The draft reference is display metadata. It is not an official document number,
-- it never consumes a trader (T-) bill number, it is not synced, and it is not part
-- of the ADR 0026 recovery numbering proof.

ALTER TABLE sales ADD COLUMN draft_reference TEXT;

CREATE UNIQUE INDEX idx_sales_stall_draft_reference
  ON sales (stall_id, draft_reference)
  WHERE draft_reference IS NOT NULL;

-- Per-stall draft counter. Starts at 1, never resets, never reuses a value.
CREATE TABLE draft_sequences (
  stall_id TEXT PRIMARY KEY NOT NULL,
  next_value INTEGER NOT NULL CHECK (next_value >= 1)
);

INSERT OR IGNORE INTO draft_sequences (stall_id, next_value)
SELECT stall_id, 1
FROM stall_binding;

-- Any stall that already has sales rows but no binding row still needs a counter.
INSERT OR IGNORE INTO draft_sequences (stall_id, next_value)
SELECT DISTINCT stall_id, 1
FROM sales;

-- Backfill open drafts in creation order so existing work shows a reference
-- immediately. Finalized and cancelled rows keep NULL; the UI falls back to the id.
WITH ordered AS (
  SELECT
    id,
    stall_id,
    ROW_NUMBER() OVER (PARTITION BY stall_id ORDER BY created_at, id) AS seq
  FROM sales
  WHERE status = 'draft'
)
UPDATE sales
SET draft_reference = (
  SELECT 'D-' || printf('%05d', ordered.seq)
  FROM ordered
  WHERE ordered.id = sales.id AND ordered.stall_id = sales.stall_id
)
WHERE status = 'draft'
  AND draft_reference IS NULL;

-- Advance each stall counter past the backfilled drafts.
UPDATE draft_sequences
SET next_value = (
  SELECT COUNT(*) + 1
  FROM sales
  WHERE sales.stall_id = draft_sequences.stall_id
    AND sales.draft_reference IS NOT NULL
)
WHERE EXISTS (
  SELECT 1
  FROM sales
  WHERE sales.stall_id = draft_sequences.stall_id
    AND sales.draft_reference IS NOT NULL
);
