-- Phase 43C: classify permanent and temporary party rows on the existing tables.
-- normalized_code is the uppercase reservation key. For example, 'KA' and
-- 'ka.' both reserve 'KA' within the same stall and party type.
-- Existing rows default to permanent. If keys collide, the unique index
-- creation fails so the conflicting records can be reviewed.

ALTER TABLE farmers
  ADD COLUMN registration_classification TEXT NOT NULL DEFAULT 'permanent'
  CHECK (registration_classification IN ('permanent', 'temporary'));

ALTER TABLE farmers
  ADD COLUMN normalized_code TEXT NOT NULL
  GENERATED ALWAYS AS (
    upper(
      CASE
        WHEN length(trim(short_code)) > 1
          AND substr(trim(short_code), -1, 1) = '.'
          AND substr(trim(short_code), -2, 1) <> '.'
        THEN substr(trim(short_code), 1, length(trim(short_code)) - 1)
        ELSE trim(short_code)
      END
    )
  ) VIRTUAL;

CREATE UNIQUE INDEX ux_farmers_stall_normalized_code
  ON farmers (stall_id, normalized_code);

ALTER TABLE traders
  ADD COLUMN registration_classification TEXT NOT NULL DEFAULT 'permanent'
  CHECK (registration_classification IN ('permanent', 'temporary'));

ALTER TABLE traders
  ADD COLUMN normalized_code TEXT NOT NULL
  GENERATED ALWAYS AS (
    upper(
      CASE
        WHEN length(trim(short_code)) > 1
          AND substr(trim(short_code), -1, 1) = '.'
          AND substr(trim(short_code), -2, 1) <> '.'
        THEN substr(trim(short_code), 1, length(trim(short_code)) - 1)
        ELSE trim(short_code)
      END
    )
  ) VIRTUAL;

CREATE UNIQUE INDEX ux_traders_stall_normalized_code
  ON traders (stall_id, normalized_code);