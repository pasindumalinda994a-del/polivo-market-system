-- Phase 38: backup capability allowlist + cloud backup catalog / upload sessions.
-- Keep capability list in sync with packages/domain/src/permissions.ts PERMISSION_CAPABILITIES.
-- Storage bucket `stall-backups` must be created as a private bucket in the project
-- (configuration pending / operator-verified). Do not claim Storage is configured until verified.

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
        'sync.view',
        'sync.reconcile',
        'sync.retry',
        'sync.recover',
        'sync.export_diagnostics'
      )
    );
$$;

CREATE TABLE IF NOT EXISTS public.stall_backup_catalog (
  backup_id text PRIMARY KEY,
  tenant_id text NOT NULL REFERENCES public.tenants (id) ON DELETE RESTRICT,
  stall_id text NOT NULL,
  device_id text NOT NULL,
  installation_id text NOT NULL,
  object_path text NOT NULL UNIQUE,
  ciphertext_sha256 text NOT NULL,
  ciphertext_byte_length bigint NOT NULL CHECK (ciphertext_byte_length > 0),
  recovery_key_id text NOT NULL,
  format_version text NOT NULL,
  external_header_json jsonb NOT NULL,
  verified_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, stall_id, backup_id)
);

CREATE INDEX IF NOT EXISTS idx_stall_backup_catalog_tenant_stall_created
  ON public.stall_backup_catalog (tenant_id, stall_id, created_at DESC);

ALTER TABLE public.stall_backup_catalog ENABLE ROW LEVEL SECURITY;

-- No direct member SELECT of backup content metadata by default.
-- Host finalize uses SECURITY DEFINER RPCs after possession verify.

CREATE TABLE IF NOT EXISTS public.stall_backup_upload_sessions (
  upload_session_id text PRIMARY KEY,
  tenant_id text NOT NULL REFERENCES public.tenants (id) ON DELETE RESTRICT,
  stall_id text NOT NULL,
  device_id text NOT NULL,
  installation_id text NOT NULL,
  credential_version bigint NOT NULL,
  backup_id text NOT NULL,
  object_path text NOT NULL,
  ciphertext_sha256 text NOT NULL,
  ciphertext_byte_length bigint NOT NULL CHECK (ciphertext_byte_length > 0),
  external_header_json jsonb NOT NULL,
  state text NOT NULL CHECK (state IN ('authorized', 'verified', 'failed', 'expired')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz,
  UNIQUE (tenant_id, backup_id)
);

CREATE INDEX IF NOT EXISTS idx_stall_backup_upload_sessions_expires
  ON public.stall_backup_upload_sessions (expires_at);

ALTER TABLE public.stall_backup_upload_sessions ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.host_authorize_backup_upload(
  p_tenant_id text,
  p_device_id text,
  p_installation_id text,
  p_credential_version bigint,
  p_backup_id text,
  p_stall_id text,
  p_ciphertext_sha256 text,
  p_ciphertext_byte_length bigint,
  p_external_header_json jsonb,
  p_recovery_key_id text,
  p_upload_session_id text,
  p_object_path text,
  p_expires_at timestamptz
)
RETURNS TABLE (
  upload_session_id text,
  object_path text,
  expires_at timestamptz,
  already_existed boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_device public.tenant_devices%ROWTYPE;
  v_existing public.stall_backup_upload_sessions%ROWTYPE;
  v_catalog public.stall_backup_catalog%ROWTYPE;
BEGIN
  SELECT * INTO v_device
  FROM public.tenant_devices d
  WHERE d.tenant_id = p_tenant_id AND d.device_id = p_device_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'DEVICE_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  IF v_device.installation_id IS DISTINCT FROM p_installation_id
     OR v_device.credential_version IS DISTINCT FROM p_credential_version
     OR v_device.role IS DISTINCT FROM 'host'
     OR v_device.enrollment_state IS DISTINCT FROM 'activated' THEN
    RAISE EXCEPTION 'DEVICE_NOT_AUTHORIZED' USING ERRCODE = 'P0001';
  END IF;

  IF p_stall_id IS NULL OR char_length(trim(p_stall_id)) < 1 THEN
    RAISE EXCEPTION 'STALL_REQUIRED' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_catalog
  FROM public.stall_backup_catalog c
  WHERE c.backup_id = p_backup_id;

  IF FOUND THEN
    IF v_catalog.ciphertext_sha256 IS DISTINCT FROM p_ciphertext_sha256
       OR v_catalog.ciphertext_byte_length IS DISTINCT FROM p_ciphertext_byte_length THEN
      RAISE EXCEPTION 'BACKUP_CONTENT_CONFLICT' USING ERRCODE = 'P0001';
    END IF;
    -- Idempotent: already catalogued — return existing object path.
    upload_session_id := p_upload_session_id;
    object_path := v_catalog.object_path;
    expires_at := p_expires_at;
    already_existed := true;
    RETURN NEXT;
    RETURN;
  END IF;

  SELECT * INTO v_existing
  FROM public.stall_backup_upload_sessions s
  WHERE s.tenant_id = p_tenant_id AND s.backup_id = p_backup_id;

  IF FOUND THEN
    IF v_existing.ciphertext_sha256 IS DISTINCT FROM p_ciphertext_sha256
       OR v_existing.ciphertext_byte_length IS DISTINCT FROM p_ciphertext_byte_length THEN
      RAISE EXCEPTION 'BACKUP_CONTENT_CONFLICT' USING ERRCODE = 'P0001';
    END IF;
    IF v_existing.state = 'authorized' AND v_existing.expires_at > now() THEN
      upload_session_id := v_existing.upload_session_id;
      object_path := v_existing.object_path;
      expires_at := v_existing.expires_at;
      already_existed := true;
      RETURN NEXT;
      RETURN;
    END IF;
  END IF;

  INSERT INTO public.stall_backup_upload_sessions (
    upload_session_id, tenant_id, stall_id, device_id, installation_id, credential_version,
    backup_id, object_path, ciphertext_sha256, ciphertext_byte_length, external_header_json,
    state, expires_at
  ) VALUES (
    p_upload_session_id, p_tenant_id, p_stall_id, p_device_id, p_installation_id, p_credential_version,
    p_backup_id, p_object_path, p_ciphertext_sha256, p_ciphertext_byte_length, p_external_header_json,
    'authorized', p_expires_at
  )
  ON CONFLICT (tenant_id, backup_id) DO UPDATE SET
    upload_session_id = EXCLUDED.upload_session_id,
    object_path = EXCLUDED.object_path,
    ciphertext_sha256 = EXCLUDED.ciphertext_sha256,
    ciphertext_byte_length = EXCLUDED.ciphertext_byte_length,
    external_header_json = EXCLUDED.external_header_json,
    state = 'authorized',
    expires_at = EXCLUDED.expires_at,
    device_id = EXCLUDED.device_id,
    installation_id = EXCLUDED.installation_id,
    credential_version = EXCLUDED.credential_version
  WHERE public.stall_backup_upload_sessions.ciphertext_sha256 = EXCLUDED.ciphertext_sha256
    AND public.stall_backup_upload_sessions.ciphertext_byte_length = EXCLUDED.ciphertext_byte_length;

  upload_session_id := p_upload_session_id;
  object_path := p_object_path;
  expires_at := p_expires_at;
  already_existed := false;
  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION public.host_finalize_backup_upload(
  p_tenant_id text,
  p_device_id text,
  p_installation_id text,
  p_credential_version bigint,
  p_backup_id text,
  p_upload_session_id text,
  p_ciphertext_sha256 text,
  p_ciphertext_byte_length bigint,
  p_receipt_id text
)
RETURNS TABLE (
  receipt_id text,
  backup_id text,
  object_path text,
  verified_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_device public.tenant_devices%ROWTYPE;
  v_session public.stall_backup_upload_sessions%ROWTYPE;
  v_catalog public.stall_backup_catalog%ROWTYPE;
  v_now timestamptz := now();
BEGIN
  SELECT * INTO v_device
  FROM public.tenant_devices d
  WHERE d.tenant_id = p_tenant_id AND d.device_id = p_device_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'DEVICE_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  -- Recheck authorization at finalization (revocation must block catalog publication).
  IF v_device.installation_id IS DISTINCT FROM p_installation_id
     OR v_device.credential_version IS DISTINCT FROM p_credential_version
     OR v_device.role IS DISTINCT FROM 'host'
     OR v_device.enrollment_state IS DISTINCT FROM 'activated' THEN
    RAISE EXCEPTION 'DEVICE_NOT_AUTHORIZED' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_catalog
  FROM public.stall_backup_catalog c
  WHERE c.backup_id = p_backup_id;

  IF FOUND THEN
    IF v_catalog.ciphertext_sha256 IS DISTINCT FROM p_ciphertext_sha256
       OR v_catalog.ciphertext_byte_length IS DISTINCT FROM p_ciphertext_byte_length THEN
      RAISE EXCEPTION 'BACKUP_CONTENT_CONFLICT' USING ERRCODE = 'P0001';
    END IF;
    receipt_id := p_receipt_id;
    backup_id := v_catalog.backup_id;
    object_path := v_catalog.object_path;
    verified_at := v_catalog.verified_at;
    RETURN NEXT;
    RETURN;
  END IF;

  SELECT * INTO v_session
  FROM public.stall_backup_upload_sessions s
  WHERE s.upload_session_id = p_upload_session_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'UPLOAD_SESSION_NOT_FOUND' USING ERRCODE = 'P0001';
  END IF;

  IF v_session.tenant_id IS DISTINCT FROM p_tenant_id
     OR v_session.backup_id IS DISTINCT FROM p_backup_id
     OR v_session.device_id IS DISTINCT FROM p_device_id THEN
    RAISE EXCEPTION 'UPLOAD_SESSION_MISMATCH' USING ERRCODE = 'P0001';
  END IF;

  IF v_session.expires_at <= v_now THEN
    UPDATE public.stall_backup_upload_sessions SET state = 'expired' WHERE upload_session_id = p_upload_session_id;
    RAISE EXCEPTION 'UPLOAD_SESSION_EXPIRED' USING ERRCODE = 'P0001';
  END IF;

  IF v_session.ciphertext_sha256 IS DISTINCT FROM p_ciphertext_sha256
     OR v_session.ciphertext_byte_length IS DISTINCT FROM p_ciphertext_byte_length THEN
    RAISE EXCEPTION 'CHECKSUM_MISMATCH' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.stall_backup_catalog (
    backup_id, tenant_id, stall_id, device_id, installation_id, object_path,
    ciphertext_sha256, ciphertext_byte_length, recovery_key_id, format_version,
    external_header_json, verified_at
  ) VALUES (
    p_backup_id, p_tenant_id, v_session.stall_id, p_device_id, p_installation_id, v_session.object_path,
    p_ciphertext_sha256, p_ciphertext_byte_length,
    COALESCE(v_session.external_header_json->>'recoveryKeyId', 'unknown'),
    COALESCE(v_session.external_header_json->>'formatVersion', 'polivo-backup-v1'),
    v_session.external_header_json, v_now
  );

  UPDATE public.stall_backup_upload_sessions
  SET state = 'verified', verified_at = v_now
  WHERE upload_session_id = p_upload_session_id;

  receipt_id := p_receipt_id;
  backup_id := p_backup_id;
  object_path := v_session.object_path;
  verified_at := v_now;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.host_authorize_backup_upload(
  text, text, text, bigint, text, text, text, bigint, jsonb, text, text, text, timestamptz
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.host_finalize_backup_upload(
  text, text, text, bigint, text, text, text, bigint, text
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.host_authorize_backup_upload(
  text, text, text, bigint, text, text, text, bigint, jsonb, text, text, text, timestamptz
) TO service_role;
GRANT EXECUTE ON FUNCTION public.host_finalize_backup_upload(
  text, text, text, bigint, text, text, text, bigint, text
) TO service_role;
