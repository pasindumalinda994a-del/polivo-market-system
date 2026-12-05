-- Phase 43D: cloud copy of vegetable-specific package rules.
-- Live push to polivo-dev stays a manual step.
-- Existing sale projections are not altered and are not backfilled.

CREATE TABLE IF NOT EXISTS public.vegetable_package_rules (
  tenant_id TEXT NOT NULL REFERENCES public.tenants (id) ON DELETE RESTRICT,
  id TEXT NOT NULL,
  stall_id TEXT NOT NULL,
  vegetable_id TEXT NOT NULL,
  package_type_id TEXT NOT NULL,
  deduction_weight_hundredths INTEGER NOT NULL CHECK (deduction_weight_hundredths >= 0),
  rent_per_package_minor BIGINT NOT NULL CHECK (rent_per_package_minor >= 0),
  is_active BOOLEAN NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, stall_id, vegetable_id, package_type_id)
);

REVOKE ALL ON TABLE public.vegetable_package_rules FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.vegetable_package_rules TO authenticated;
ALTER TABLE public.vegetable_package_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vegetable_package_rules FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS vegetable_package_rules_select_member ON public.vegetable_package_rules;
CREATE POLICY vegetable_package_rules_select_member ON public.vegetable_package_rules
  FOR SELECT TO authenticated
  USING (public.has_active_reporting_access(tenant_id));

CREATE OR REPLACE FUNCTION public.polivo_sync_apply_vegetable_package_rule(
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
  v_version text := p_event->>'eventSchemaVersion';
  v_payload jsonb := p_event->'payload';
  v_rule jsonb;
BEGIN
  IF v_type IS NULL OR v_type NOT IN (
    'polivo.vegetable_package_rule.saved',
    'polivo.vegetable_package_rule.status_changed'
  ) THEN
    RETURN;
  END IF;
  IF v_version IS DISTINCT FROM '1' THEN
    RAISE EXCEPTION 'UNSUPPORTED_EVENT_VERSION:%:%', v_type, v_version;
  END IF;
  v_rule := v_payload->'rule';
  IF v_rule IS NULL THEN
    RAISE EXCEPTION 'MISSING_PACKAGE_RULE_PAYLOAD';
  END IF;
  INSERT INTO public.vegetable_package_rules (
    tenant_id, id, stall_id, vegetable_id, package_type_id,
    deduction_weight_hundredths, rent_per_package_minor, is_active, revision,
    created_at, updated_at
  ) VALUES (
    p_tenant_id,
    v_rule->>'id',
    p_stall_id,
    v_rule->>'vegetableId',
    v_rule->>'packageTypeId',
    (v_rule->>'deductionWeightHundredths')::integer,
    (v_rule->>'rentPerPackageMinor')::bigint,
    COALESCE((v_rule->>'isActive')::boolean, true),
    COALESCE((v_rule->>'revision')::integer, 1),
    (v_rule->>'createdAt')::timestamptz,
    (v_rule->>'updatedAt')::timestamptz
  )
  ON CONFLICT (tenant_id, id) DO UPDATE SET
    vegetable_id = EXCLUDED.vegetable_id,
    package_type_id = EXCLUDED.package_type_id,
    deduction_weight_hundredths = EXCLUDED.deduction_weight_hundredths,
    rent_per_package_minor = EXCLUDED.rent_per_package_minor,
    is_active = EXCLUDED.is_active,
    revision = EXCLUDED.revision,
    updated_at = EXCLUDED.updated_at
  WHERE public.vegetable_package_rules.revision <= EXCLUDED.revision;
END;
$$;

REVOKE ALL ON FUNCTION public.polivo_sync_apply_vegetable_package_rule(text, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.polivo_sync_apply_vegetable_package_rule(text, text, jsonb) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.polivo_sync_apply_vegetable_package_rule(text, text, jsonb) TO service_role;

-- Call the rule apply after each existing ingestion apply, without copying the apply function.
DO $$
DECLARE
  def text;
  party_call text := 'PERFORM public.polivo_sync_record_party_identity(p_tenant_id, p_stall_id, v_event);';
  apply_call text := 'PERFORM public.polivo_sync_apply_event(p_tenant_id, p_stall_id, v_event);';
  addition text := ' PERFORM public.polivo_sync_apply_vegetable_package_rule(p_tenant_id, p_stall_id, v_event);';
BEGIN
  SELECT pg_get_functiondef(
    'public.apply_sync_ingestion_group(text,text,text,text,integer,text,integer,text,jsonb,jsonb)'::regprocedure
  )
  INTO def;
  IF def IS NULL THEN
    RAISE EXCEPTION 'vegetable package rule migration could not read the sync ingestion function';
  END IF;
  IF strpos(def, 'polivo_sync_apply_vegetable_package_rule') > 0 THEN
    RETURN;
  END IF;
  IF strpos(def, party_call) > 0 THEN
    EXECUTE replace(def, party_call, party_call || addition);
    RETURN;
  END IF;
  IF strpos(def, apply_call) > 0 THEN
    EXECUTE replace(def, apply_call, apply_call || addition);
    RETURN;
  END IF;
  RAISE EXCEPTION 'vegetable package rule migration could not find the sync apply call';
END $$;
