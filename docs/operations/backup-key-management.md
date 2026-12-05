# Backup key management

Phase: 38 — Local and cloud backup workflows  
Decision: [0025-local-and-cloud-backup-workflows.md](../decisions/0025-local-and-cloud-backup-workflows.md)

## Design

- Package encryption: AES-256-GCM (`polivo-backup-v1`).
- Data-encryption key (DEK) is random per backup and wrapped by a passphrase-derived key via Node `scrypt`.
- Authenticated associated data binds format version, backup id, tenant id, and stall id.
- External header carries only format version, backup id, recovery-key id/version, ciphertext size, and ciphertext SHA-256.

## Operational vs recovery custody

- **Operational unwrap cache:** the stall service may store the recovery passphrase material under the host secure-storage adapter (DPAPI on Windows production hosts; simulated file in development). This is for convenience on the running host.
- **Independent recovery:** a passphrase-based wrap remains usable after original Windows-account or machine loss **when the operator retains the passphrase**. Do not rely on DPAPI alone for off-host disaster recovery.

## Rules

- Never include an unprotected recovery key beside its backup artifact.
- Never log keys, passphrases, or signed upload/download URLs.
- Never send keys to analytics.
- Never export device authentication private keys to solve backup portability.
- Preserve access to old key versions while retained backups require them.
- Host identity recovery belongs to Phase 39.

## Production readiness blocker

Recovery-key **custody procedure** (who holds the passphrase, how it is stored offline, rotation, dual control) is **not yet approved**. Interfaces and tests exist; production recovery readiness remains blocked until custody is configured and drilled.
