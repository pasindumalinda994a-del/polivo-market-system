# Cloud platform disaster recovery (runbook)

Phase: 39 — Restore and host replacement  
Related: [restore-and-host-replacement.md](./restore-and-host-replacement.md), [ADR 0026](../decisions/0026-restore-and-host-replacement.md)

This runbook is for **platform-wide** cloud provider recovery. It is **not** routine stall restoration. Do **not** execute a production provider restore during Phase 39 implementation.

## Principles

- Do not automatically restore an entire cloud project to recover one stall.
- Database rollback does not roll back object storage, Clerk, or host state.
- If a cloud rollback loses accepted events that hosts have already pruned, report the missing recovery source and block unsupported claims of complete recovery.

## Checklist (operator)

1. Suspend ingestion and affected administrative writes.
2. Record the intended provider restore point (timestamp / backup id).
3. Restore into an **isolated** environment first where the provider supports it.
4. Verify tenant data and row-level security.
5. Account for separately protected Storage objects (`stall-backups` and others).
6. Re-establish current enrollment and revocation authority.
7. Reconcile surviving host histories against restored cloud receipts.
8. Invalidate stale sessions, grants, and upload authorizations.
9. Review external Clerk identity dependencies.
10. Stage reopen with parity checks; do not claim complete recovery without evidence.

## Status labels

Record provider protection as one of: **Verified configured**, **Configuration pending**, **Unsupported**, or **Not yet verified**.
