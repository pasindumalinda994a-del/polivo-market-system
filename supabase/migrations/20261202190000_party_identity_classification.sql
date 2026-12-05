-- Phase 43C: persist party registration classification on cloud reporting copies.
-- Existing rows stay permanent. normalized_code is the uppercase reservation key.
-- A unique index failure means two rows already share a key. Do not merge them.
-- Live push to polivo-dev stays a manual step.

ALTER TABLE public.farmers
  ADD COLUMN IF NOT EXISTS registration_classification TEXT NOT NULL DEFAULT 'permanent'
    CHECK (registration_classification IN ('permanent', 'temporary'));

ALTER TABLE public.farmers
  ADD COLUMN IF NOT EXISTS normalized_code TEXT;

UPDATE public.farmers
SET normalized_code = upper(
  CASE
    WHEN length(btrim(short_code)) > 1
      AND right(btrim(short_code), 1) = '.'
      AND right(btrim(short_code), 2) IS DISTINCT FROM '..'
    THEN left(btrim(short_code), length(btrim(short_code)) - 1)
    ELSE btrim(short_code)
  END
)
WHERE normalized_code IS NULL;

ALTER TABLE public.farmers
  ALTER COLUMN normalized_code SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ux_farmers_tenant_stall_normalized_code
  ON public.farmers (tenant_id, stall_id, normalized_code);

ALTER TABLE public.traders
  ADD COLUMN IF NOT EXISTS registration_classification TEXT NOT NULL DEFAULT 'permanent'
    CHECK (registration_classification IN ('permanent', 'temporary'));

ALTER TABLE public.traders
  ADD COLUMN IF NOT EXISTS normalized_code TEXT;

UPDATE public.traders
SET normalized_code = upper(
  CASE
    WHEN length(btrim(short_code)) > 1
      AND right(btrim(short_code), 1) = '.'
      AND right(btrim(short_code), 2) IS DISTINCT FROM '..'
    THEN left(btrim(short_code), length(btrim(short_code)) - 1)
    ELSE btrim(short_code)
  END
)
WHERE normalized_code IS NULL;

ALTER TABLE public.traders
  ALTER COLUMN normalized_code SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ux_traders_tenant_stall_normalized_code
  ON public.traders (tenant_id, stall_id, normalized_code);

CREATE OR REPLACE FUNCTION public.polivo_sync_record_party_identity(
  p_tenant_id text,
  p_stall_id text,
  p_event jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_type text := p_event->>'eventType';
  v_payload jsonb := p_event->'payload';
  v_party jsonb;
  v_code text;
  v_class text;
  v_norm text;
BEGIN
  IF v_type IN ('polivo.farmer.created', 'polivo.farmer.updated', 'polivo.farmer.status_changed') THEN
    v_party := v_payload->'farmer';
  ELSIF v_type IN ('polivo.buyer.created', 'polivo.buyer.updated', 'polivo.buyer.status_changed') THEN
    v_party := COALESCE(v_payload->'buyer', v_payload->'trader');
  ELSE
    RETURN;
  END IF;

  IF v_party IS NULL OR jsonb_typeof(v_party) <> 'object' THEN
    RETURN;
  END IF;

  v_code := btrim(COALESCE(v_party->>'shortCode', ''));
  v_class := COALESCE(NULLIF(v_party->>'registrationClassification', ''), 'permanent');
  IF v_class NOT IN ('permanent', 'temporary') THEN
    v_class := 'permanent';
  END IF;
  v_norm := NULLIF(btrim(COALESCE(v_party->>'normalizedCode', '')), '');
  IF v_norm IS NULL THEN
    v_norm := upper(
      CASE
        WHEN length(v_code) > 1
          AND right(v_code, 1) = '.'
          AND right(v_code, 2) IS DISTINCT FROM '..'
        THEN left(v_code, length(v_code) - 1)
        ELSE v_code
      END
    );
  END IF;

  IF v_type LIKE 'polivo.farmer.%' THEN
    UPDATE public.farmers
    SET registration_classification = v_class,
        normalized_code = v_norm
    WHERE tenant_id = p_tenant_id
      AND id = v_party->>'id';
  ELSE
    UPDATE public.traders
    SET registration_classification = v_class,
        normalized_code = v_norm
    WHERE tenant_id = p_tenant_id
      AND id = v_party->>'id';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.polivo_sync_record_party_identity(text, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.polivo_sync_record_party_identity(text, text, jsonb) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.polivo_sync_record_party_identity(text, text, jsonb) TO service_role;

-- Call the identity update after each existing apply, without copying the apply function.
DO $$
DECLARE
  def text;
  target text := 'PERFORM public.polivo_sync_apply_event(p_tenant_id, p_stall_id, v_event);';
  replacement text := 'PERFORM public.polivo_sync_apply_event(p_tenant_id, p_stall_id, v_event); PERFORM public.polivo_sync_record_party_identity(p_tenant_id, p_stall_id, v_event);';
BEGIN
  SELECT pg_get_functiondef(
    'public.apply_sync_ingestion_group(text,text,text,text,integer,text,integer,text,jsonb,jsonb)'::regprocedure
  )
  INTO def;
  IF def IS NULL OR strpos(def, target) = 0 THEN
    RAISE EXCEPTION 'party identity migration could not find the sync apply call';
  END IF;
  IF strpos(def, 'polivo_sync_record_party_identity') > 0 THEN
    RETURN;
  END IF;
  EXECUTE replace(def, target, replacement);
END $$;
