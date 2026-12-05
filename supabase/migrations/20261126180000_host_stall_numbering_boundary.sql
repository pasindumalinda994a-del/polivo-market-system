-- Phase 39: host-readable stall document numbering boundary for recovery assess.
-- Returns max issued numeric farmer/trader bill numbers and payment reference numbers.
-- Empty tables yield 0 (readable empty). Call only after host possession verify.

CREATE OR REPLACE FUNCTION public.host_get_stall_numbering_boundary(
  p_tenant_id text,
  p_device_id text,
  p_installation_id text,
  p_credential_version bigint
)
RETURNS TABLE (
  stall_id text,
  max_farmer_bill_number bigint,
  max_trader_bill_number bigint,
  max_payment_reference_number bigint,
  observed_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_device public.tenant_devices%ROWTYPE;
  v_stall_id text;
BEGIN
  SELECT * INTO v_device
  FROM public.tenant_devices d
  WHERE d.tenant_id = p_tenant_id AND d.device_id = p_device_id
  FOR SHARE;

  IF NOT FOUND
     OR v_device.role <> 'host'
     OR v_device.enrollment_state <> 'activated'
     OR v_device.installation_id IS DISTINCT FROM p_installation_id
     OR v_device.credential_version IS DISTINCT FROM p_credential_version THEN
    RAISE EXCEPTION 'HOST_NOT_AUTHORIZED' USING ERRCODE = 'P0001';
  END IF;

  -- Phase 31 stall binding: stall_id equals tenant_id for the activated host stream.
  v_stall_id := p_tenant_id;

  RETURN QUERY
  SELECT
    v_stall_id,
    COALESCE(
      (
        SELECT MAX(fb.bill_number::bigint)
        FROM public.farmer_bills fb
        WHERE fb.tenant_id = p_tenant_id
          AND fb.stall_id = v_stall_id
          AND fb.bill_number ~ '^[0-9]+$'
      ),
      0
    ),
    COALESCE(
      (
        SELECT MAX(tb.bill_number::bigint)
        FROM public.trader_bills tb
        WHERE tb.tenant_id = p_tenant_id
          AND tb.stall_id = v_stall_id
          AND tb.bill_number ~ '^[0-9]+$'
      ),
      0
    ),
    COALESCE(
      (
        SELECT MAX(p.reference_number::bigint)
        FROM public.payments p
        WHERE p.tenant_id = p_tenant_id
          AND p.stall_id = v_stall_id
          AND p.reference_number ~ '^[0-9]+$'
      ),
      0
    ),
    now();
END;
$$;

REVOKE ALL ON FUNCTION public.host_get_stall_numbering_boundary(text, text, text, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.host_get_stall_numbering_boundary(text, text, text, bigint) TO service_role;
