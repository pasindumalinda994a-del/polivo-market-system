-- Phase 39: recovery capabilities, durable cloud recovery jobs, backup download sessions,
-- and atomic host replacement / fence with expected state_revision.

CREATE OR REPLACE FUNCTION public.polivo_capabilities_are_known(p_capabilities jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT
    jsonb_typeof(p_capabilities) = 'array'
    AND NOT EXISTS (
      SELECT 1
      FROM jsonb_array_elements_text(p_capabilities) AS c(value)
      WHERE c.value NOT IN (
        'bills.create',
        'bills.edit_draft',
        'bills.finalize',
        'bills.change_selling_price',
        'bills.change_commission',
        'bills.add_change_deductions',
        'bills.correct_finalized',
        'bills.cancel_finalized',
        'payments.receive_trader',
        'payments.pay_farmer',
        'payments.record_cheque',
        'payments.reverse',
        'reports.view_financial',
        'parties.register_edit',
        'catalog.manage',
        'commission.manage',
        'accounts.view',
        'accounts.opening_prepare',
        'accounts.opening_post',
        'accounts.opening_correct',
        'documents.print',
        'documents.reprint',
        'inventory.manage_arrivals',
        'inventory.adjust',
        'data.export',
        'staff.manage',
        'settings.manage',
        'backups.view',
        'backups.create',
        'backups.manage_policy',
        'backups.manage_destinations',
        'backups.verify',
        'backups.prune',
        'backups.restore',
        'recovery.inspect',
        'recovery.prepare',
        'recovery.authorize_restore',
        'recovery.authorize_replace',
        'recovery.cutover',
        'recovery.view_diagnostics',
        'recovery.cancel',
        'sync.view',
        'sync.reconcile',
        'sync.retry',
        'sync.recover',
        'sync.export_diagnostics'
      )
    );
$$;

CREATE TABLE IF NOT EXISTS public.stall_recovery_jobs (
  recovery_job_id text PRIMARY KEY,
  tenant_id text NOT NULL REFERENCES public.tenants (id) ON DELETE RESTRICT,
  stall_id text NOT NULL,
  backup_id text NOT NULL,
  backup_checksum_sha256 text NOT NULL,
  scenario text NOT NULL,
  state text NOT NULL,
  expected_authority_revision bigint,
  previous_host_device_id text,
  destination_host_device_id text,
  new_installation_id text,
  stream_generation integer,
  old_host_isolation_attested boolean NOT NULL DEFAULT false,
  plan_fingerprint text,
  created_by_subject text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  finalized_at timestamptz,
  error_code text,
  error_message text
);

CREATE INDEX IF NOT EXISTS idx_stall_recovery_jobs_tenant_stall_updated
  ON public.stall_recovery_jobs (tenant_id, stall_id, updated_at DESC);

ALTER TABLE public.stall_recovery_jobs ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.stall_backup_download_sessions (
  download_session_id text PRIMARY KEY,
  tenant_id text NOT NULL REFERENCES public.tenants (id) ON DELETE RESTRICT,
  stall_id text NOT NULL,
  backup_id text NOT NULL,
  recovery_job_id text NOT NULL,
  device_id text NOT NULL,
  installation_id text NOT NULL,
  object_path text NOT NULL,
  ciphertext_sha256 text NOT NULL,
  ciphertext_byte_length bigint NOT NULL CHECK (ciphertext_byte_length > 0),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stall_backup_download_sessions_tenant_backup
  ON public.stall_backup_download_sessions (tenant_id, stall_id, backup_id);

ALTER TABLE public.stall_backup_download_sessions ENABLE ROW LEVEL SECURITY;

-- Owner-authorized recovery job create (Clerk JWT / authenticated).
CREATE OR REPLACE FUNCTION public.owner_create_recovery_job(
  p_tenant_id text,
  p_stall_id text,
  p_recovery_job_id text,
  p_backup_id text,
  p_backup_checksum_sha256 text,
  p_scenario text,
  p_expected_authority_revision bigint
)
RETURNS TABLE (recovery_job_id text, state text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub text := auth.jwt()->>'sub';
  v_role text;
BEGIN
  IF v_sub IS NULL OR length(v_sub) = 0 THEN
    RAISE EXCEPTION 'unauthenticated';
  END IF;

  SELECT m.role INTO v_role
  FROM public.tenant_memberships m
  WHERE m.tenant_id = p_tenant_id
    AND m.identity_provider = 'clerk'
    AND m.external_subject = v_sub
    AND m.status = 'active';

  IF v_role IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF p_tenant_id IS DISTINCT FROM p_stall_id THEN
    -- Current product binding: stall_id = tenant_id
    RAISE EXCEPTION 'stall_mismatch';
  END IF;

  INSERT INTO public.stall_recovery_jobs (
    recovery_job_id, tenant_id, stall_id, backup_id, backup_checksum_sha256,
    scenario, state, expected_authority_revision, created_by_subject
  ) VALUES (
    p_recovery_job_id, p_tenant_id, p_stall_id, p_backup_id, p_backup_checksum_sha256,
    p_scenario, 'requested', p_expected_authority_revision, v_sub
  );

  recovery_job_id := p_recovery_job_id;
  state := 'requested';
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.owner_create_recovery_job(text, text, text, text, text, text, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.owner_create_recovery_job(text, text, text, text, text, text, bigint) TO authenticated;

-- Atomic host replacement: fence previous activated host and activate destination with expected revision.
CREATE OR REPLACE FUNCTION public.host_replace_authority(
  p_tenant_id text,
  p_stall_id text,
  p_recovery_job_id text,
  p_previous_host_device_id text,
  p_expected_authority_revision bigint,
  p_new_host_device_id text,
  p_new_installation_id text,
  p_new_public_key text,
  p_old_host_isolation_attested boolean
)
RETURNS TABLE (
  success boolean,
  new_authority_revision bigint,
  previous_host_fenced boolean,
  stream_generation integer,
  error_code text,
  error_message text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prev public.tenant_devices%ROWTYPE;
  v_new public.tenant_devices%ROWTYPE;
  v_job public.stall_recovery_jobs%ROWTYPE;
  v_rev bigint;
  v_gen integer;
  v_other_active integer;
BEGIN
  IF p_old_host_isolation_attested IS NOT TRUE THEN
    success := false;
    new_authority_revision := NULL;
    previous_host_fenced := false;
    stream_generation := NULL;
    error_code := 'ISOLATION_ATTESTATION_REQUIRED';
    error_message := 'Old-host isolation must be attested before replacement activation.';
    RETURN NEXT;
    RETURN;
  END IF;

  SELECT * INTO v_job
  FROM public.stall_recovery_jobs
  WHERE recovery_job_id = p_recovery_job_id
    AND tenant_id = p_tenant_id
    AND stall_id = p_stall_id
  FOR UPDATE;

  IF NOT FOUND THEN
    success := false;
    new_authority_revision := NULL;
    previous_host_fenced := false;
    stream_generation := NULL;
    error_code := 'RECOVERY_JOB_NOT_FOUND';
    error_message := 'Recovery job not found.';
    RETURN NEXT;
    RETURN;
  END IF;

  SELECT * INTO v_prev
  FROM public.tenant_devices
  WHERE tenant_id = p_tenant_id
    AND device_id = p_previous_host_device_id
  FOR UPDATE;

  IF NOT FOUND OR v_prev.role IS DISTINCT FROM 'host' THEN
    success := false;
    new_authority_revision := NULL;
    previous_host_fenced := false;
    stream_generation := NULL;
    error_code := 'PREVIOUS_HOST_NOT_FOUND';
    error_message := 'Previous host device not found.';
    RETURN NEXT;
    RETURN;
  END IF;

  IF v_prev.state_revision IS DISTINCT FROM p_expected_authority_revision THEN
    success := false;
    new_authority_revision := NULL;
    previous_host_fenced := false;
    stream_generation := NULL;
    error_code := 'AUTHORITY_REVISION_MISMATCH';
    error_message := 'Expected authority revision does not match current host revision.';
    RETURN NEXT;
    RETURN;
  END IF;

  -- Fence previous host.
  v_rev := v_prev.state_revision + 1;
  UPDATE public.tenant_devices
  SET enrollment_state = 'revoked',
      state_revision = v_rev,
      updated_at = now()
  WHERE tenant_id = p_tenant_id
    AND device_id = p_previous_host_device_id;

  -- Ensure no other activated host remains for this stall/tenant.
  SELECT count(*) INTO v_other_active
  FROM public.tenant_devices
  WHERE tenant_id = p_tenant_id
    AND role = 'host'
    AND enrollment_state = 'activated'
    AND device_id IS DISTINCT FROM p_new_host_device_id;

  IF v_other_active > 0 THEN
    -- Also fence any stragglers (should be rare after previous update).
    UPDATE public.tenant_devices
    SET enrollment_state = 'revoked',
        state_revision = state_revision + 1,
        updated_at = now()
    WHERE tenant_id = p_tenant_id
      AND role = 'host'
      AND enrollment_state = 'activated'
      AND device_id IS DISTINCT FROM p_new_host_device_id;
  END IF;

  SELECT * INTO v_new
  FROM public.tenant_devices
  WHERE tenant_id = p_tenant_id
    AND device_id = p_new_host_device_id
  FOR UPDATE;

  IF NOT FOUND THEN
    success := false;
    new_authority_revision := NULL;
    previous_host_fenced := true;
    stream_generation := NULL;
    error_code := 'NEW_HOST_NOT_FOUND';
    error_message := 'Destination host must be enrolled before authority transfer.';
    RETURN NEXT;
    RETURN;
  END IF;

  v_gen := COALESCE(v_job.stream_generation, 1) + 1;

  UPDATE public.tenant_devices
  SET enrollment_state = 'activated',
      installation_id = p_new_installation_id,
      public_key = COALESCE(p_new_public_key, public_key),
      state_revision = COALESCE(state_revision, 1) + 1,
      updated_at = now()
  WHERE tenant_id = p_tenant_id
    AND device_id = p_new_host_device_id
  RETURNING state_revision INTO v_rev;

  UPDATE public.stall_recovery_jobs
  SET state = 'authority_transfer_pending',
      previous_host_device_id = p_previous_host_device_id,
      destination_host_device_id = p_new_host_device_id,
      new_installation_id = p_new_installation_id,
      stream_generation = v_gen,
      old_host_isolation_attested = true,
      expected_authority_revision = v_rev,
      updated_at = now()
  WHERE recovery_job_id = p_recovery_job_id;

  success := true;
  new_authority_revision := v_rev;
  previous_host_fenced := true;
  stream_generation := v_gen;
  error_code := NULL;
  error_message := NULL;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.host_replace_authority(text, text, text, text, bigint, text, text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.host_replace_authority(text, text, text, text, bigint, text, text, text, boolean) TO service_role;

-- Authorized private download session for a cataloged backup (no arbitrary URLs).
CREATE OR REPLACE FUNCTION public.host_authorize_backup_download(
  p_tenant_id text,
  p_stall_id text,
  p_device_id text,
  p_installation_id text,
  p_backup_id text,
  p_recovery_job_id text,
  p_download_session_id text,
  p_expires_at timestamptz
)
RETURNS TABLE (
  download_session_id text,
  object_path text,
  ciphertext_sha256 text,
  ciphertext_byte_length bigint,
  external_header_json jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_device public.tenant_devices%ROWTYPE;
  v_catalog public.stall_backup_catalog%ROWTYPE;
BEGIN
  SELECT * INTO v_device
  FROM public.tenant_devices
  WHERE tenant_id = p_tenant_id
    AND device_id = p_device_id
  FOR SHARE;

  IF NOT FOUND
     OR v_device.role IS DISTINCT FROM 'host'
     OR v_device.enrollment_state IS DISTINCT FROM 'activated'
     OR v_device.installation_id IS DISTINCT FROM p_installation_id THEN
    RAISE EXCEPTION 'forbidden_host';
  END IF;

  SELECT * INTO v_catalog
  FROM public.stall_backup_catalog
  WHERE tenant_id = p_tenant_id
    AND stall_id = p_stall_id
    AND backup_id = p_backup_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'backup_not_found';
  END IF;

  INSERT INTO public.stall_backup_download_sessions (
    download_session_id, tenant_id, stall_id, backup_id, recovery_job_id,
    device_id, installation_id, object_path, ciphertext_sha256,
    ciphertext_byte_length, expires_at
  ) VALUES (
    p_download_session_id, p_tenant_id, p_stall_id, p_backup_id, p_recovery_job_id,
    p_device_id, p_installation_id, v_catalog.object_path, v_catalog.ciphertext_sha256,
    v_catalog.ciphertext_byte_length, p_expires_at
  );

  download_session_id := p_download_session_id;
  object_path := v_catalog.object_path;
  ciphertext_sha256 := v_catalog.ciphertext_sha256;
  ciphertext_byte_length := v_catalog.ciphertext_byte_length;
  external_header_json := v_catalog.external_header_json;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.host_authorize_backup_download(text, text, text, text, text, text, text, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.host_authorize_backup_download(text, text, text, text, text, text, text, timestamptz) TO service_role;
