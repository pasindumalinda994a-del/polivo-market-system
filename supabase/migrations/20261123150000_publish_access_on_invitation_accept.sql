-- After invitation accept, publish a fresh access config snapshot so host Desktop
-- can list the new membership for local staff activation (Phase 33 pull/apply).

CREATE OR REPLACE FUNCTION public.accept_tenant_invitation(
  p_token_hash text
)
RETURNS TABLE (tenant_id text, membership_id text, access_role text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor text;
  v_email text;
  v_inv public.tenant_invitations%ROWTYPE;
  v_existing public.tenant_memberships%ROWTYPE;
  v_membership_id text;
BEGIN
  v_actor := public.polivo_require_clerk_sub();
  v_email := public.polivo_jwt_verified_email();

  IF p_token_hash IS NULL OR char_length(trim(p_token_hash)) < 32 THEN
    RAISE EXCEPTION 'INVALID_TOKEN' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_inv
  FROM public.tenant_invitations AS i
  WHERE i.token_hash = trim(p_token_hash)
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_TOKEN' USING ERRCODE = 'P0001';
  END IF;

  IF v_inv.status = 'accepted' AND v_inv.accepted_by_subject = v_actor THEN
    SELECT m.id, m.access_role INTO v_membership_id, access_role
    FROM public.tenant_memberships AS m
    WHERE m.tenant_id = v_inv.tenant_id
      AND m.identity_provider = 'clerk'
      AND m.external_subject = v_actor
    LIMIT 1;
    tenant_id := v_inv.tenant_id;
    membership_id := COALESCE(v_membership_id, '');
    RETURN NEXT;
    RETURN;
  END IF;

  IF v_inv.status <> 'pending' THEN
    RAISE EXCEPTION 'INVALID_TOKEN' USING ERRCODE = 'P0001';
  END IF;

  IF v_inv.expires_at <= now() THEN
    UPDATE public.tenant_invitations SET status = 'expired' WHERE id = v_inv.id;
    RAISE EXCEPTION 'INVALID_TOKEN' USING ERRCODE = 'P0001';
  END IF;

  IF v_inv.email_normalized <> v_email THEN
    RAISE EXCEPTION 'INVALID_TOKEN' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_existing
  FROM public.tenant_memberships AS m
  WHERE m.tenant_id = v_inv.tenant_id
    AND m.identity_provider = 'clerk'
    AND m.external_subject = v_actor
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.status <> 'active' THEN
      -- Do not reactivate previously removed members via invitation.
      RAISE EXCEPTION 'MEMBERSHIP_INACTIVE' USING ERRCODE = 'P0001';
    END IF;
    RAISE EXCEPTION 'ALREADY_MEMBER' USING ERRCODE = 'P0001';
  END IF;

  v_membership_id := public.polivo_new_id('mem_');

  INSERT INTO public.tenant_memberships (
    id, tenant_id, identity_provider, external_subject, status, access_role, capabilities, created_at, updated_at
  ) VALUES (
    v_membership_id, v_inv.tenant_id, 'clerk', v_actor, 'active', v_inv.access_role, v_inv.capabilities, now(), now()
  );

  UPDATE public.tenant_invitations
  SET status = 'accepted', accepted_at = now(), accepted_by_subject = v_actor
  WHERE id = v_inv.id;

  PERFORM public.polivo_write_admin_audit(
    public.polivo_new_id('aud_'),
    v_inv.tenant_id,
    v_actor,
    'invitation.accepted',
    'invitation',
    v_inv.id,
    jsonb_build_object('status', 'pending'),
    jsonb_build_object('status', 'accepted', 'membership_id', v_membership_id, 'access_role', v_inv.access_role),
    NULL
  );

  -- Publish complete-replacement access snapshot so hosts can pull the new membership.
  PERFORM public.polivo_publish_access_config(v_inv.tenant_id, v_actor);

  tenant_id := v_inv.tenant_id;
  membership_id := v_membership_id;
  access_role := v_inv.access_role;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_tenant_invitation(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_tenant_invitation(text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.accept_tenant_invitation(text) FROM anon;
