# Credential Rotation

Rotate credentials when exposure is suspected, staff leave, devices are replaced, or scheduled policy requires it. Deleting a value from the current environment file or repository does **not** revoke a credential that may already exist in history, logs, backups, or operator machines.

## Inventory classes

| Class | Examples | Storage |
|-------|----------|---------|
| Public application config | `NEXT_PUBLIC_*` Clerk/Supabase keys, app URL | Browser / renderer safe |
| Server secret | `CLERK_SECRET_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL` | Web host only; never desktop renderer |
| Host secret | Device private keys, TLS PEMs, session secret hashes | DPAPI / credential root |
| Recovery secret | Backup recovery key material | Off-host custody (operator process) |
| Test-only setting | `POLIVO_SECURE_STORAGE=simulated`, insecure HTTP, backup policy fixture | Development only |

## Rotation procedures

### Clerk

1. Create a new secret key in the Clerk dashboard for the correct environment (dev/staging/production).
2. Update the web host environment (`CLERK_SECRET_KEY`); keep publishable key aligned.
3. Restart web processes; invalidate sessions if the provider supports forced sign-out.
4. Retire the old secret after traffic moves. Treat any prior commit or chat paste as compromised until rotated.

### Supabase

1. Rotate the secret/service role key in the Supabase project settings for that environment.
2. Update `SUPABASE_SECRET_KEY` (and publishable key if rotated) on the web host only.
3. Confirm privileged routes still authorize before apply; confirm user-context RLS paths still work with Clerk tokens.
4. Rotate database passwords separately from API keys when `DATABASE_URL` is used for admin tooling.

### Host device keys

1. Prefer Phase 39 host replacement (new keys) over copying DPAPI blobs between machines.
2. Revoke the previous host device in cloud after the new host is activated and fenced.
3. Rotate terminal credentials by revoking and re-enrolling; do not transplant private keys.

### Local staff credentials

1. Reset PIN/password through approved staff-admin flows; affected sessions must invalidate.
2. Disable departed staff before rotating shared stall practices.
3. After permission profile changes, confirm access sync / permission refresh reaches the host.

### Backup recovery keys

1. Keep recovery keys off the host operational disk where policy requires.
2. When a recovery key may be exposed, generate a new key, re-wrap future backups, and treat prior artifacts as higher risk.
3. Record custody holders outside this repository.

### Enrollment and setup grants

1. Treat enrollment secrets and setup/permission-refresh grants as single-use and time-limited.
2. Cancel unused grants; never paste grant secrets into tickets or diagnostics.

## After suspected exposure

1. Identify credential type and blast radius (which environment, which stalls).
2. Rotate first; then remove unsafe copies from active config.
3. Search logs and diagnostic bundles for redaction gaps; do not reprint secret values in reports.
4. Document history-remediation (git history, shared drives) as an ops task — file deletion alone is insufficient.
5. Record the incident in the [findings register](../security/findings-register.md) or ops incident notes.
