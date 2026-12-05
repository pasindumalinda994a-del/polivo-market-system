# Access-Control Matrix

Executable map of sensitive operations to authentication, scope, and capabilities. Capability identifiers come from `packages/domain/src/permissions.ts` and cloud `polivo_capabilities_are_known`. Do not infer permission from a role name alone when profiles are configurable.

Legend:

- **Auth**: Clerk session | host Ed25519 | device proof + local staff session | loopback-only
- **Scope**: tenant / stall / device / installation binding
- **Freshness**: membership/session/snapshot revision checks

## Platform and tenant administration (web)

| Operation | Auth | Scope | Required authority | Notes |
|-----------|------|-------|--------------------|-------|
| Platform directory/detail/audit | Clerk | platform_administrators | Trusted platform admin row | Not financial access (ADR 0024) |
| Create tenant / ownership RPCs | Clerk | caller subject | Owner SECURITY DEFINER RPCs | Last-owner protection in SQL |
| Invite / revoke / accept invitation | Clerk | tenant | Owner for invite/revoke; recipient for accept | Email/expiry/scope enforced |
| Membership / permission profile change | Clerk | tenant | Owner | Publishes access config |
| Stall profile revision | Clerk | tenant | Owner or platform admin | No suspend/archive yet |
| Device grant / revoke | Clerk | tenant | Owner | Host/terminal lifecycle |
| Local staff setup / permission-refresh grant | Clerk | tenant | Owner | One-time secrets; redeem is machine path |
| Host replace authority | Clerk | tenant | Owner | `/api/recovery/host-replace` protected |

## Host machine cloud APIs

| Operation | Auth | Scope | Required authority | Notes |
|-----------|------|-------|--------------------|-------|
| Device enrollment redeem/confirm/rotate | Grant secret + possession | tenant/device | Time-limited grant | Not Clerk |
| Sync ingest | Host Ed25519 | tenant+device+installation | Activated host | `polivo-ingest-v1` |
| Config pull/ack | Host Ed25519 | tenant+device | Activated host | Revision/rollback checks |
| Backup upload authorize/finalize | Host Ed25519 | tenant+stall | Activated host | Private Storage sessions |
| Backup download authorize | Host Ed25519 | catalog path | Activated host | No arbitrary URLs |
| Numbering boundary | Host Ed25519 | stall | Activated host | Recovery assess only |

## Local stall-service (device proof + staff session unless noted)

| Operation | Capability | Audit / notes |
|-----------|------------|---------------|
| Staff sign-in / sign-out | (credential verify) | Rate-limited; sessions hashed |
| Activate staff / owner setup | staff.manage / setup grant | Loopback for sensitive redeem |
| Farmer/buyer CRUD | parties.register_edit | |
| Vegetables / package types | catalog.manage | |
| Commission policy | commission.manage | |
| Accounts view / openings | accounts.view / opening_* | Commit-boundary auth |
| Draft/finalize sales | bills.create / edit_draft / finalize | |
| Correct / cancel finalized | bills.correct_finalized / cancel_finalized | No silent overwrite |
| Payments receive/pay/cheque/reverse | payments.* | |
| Print / reprint | documents.print / reprint | |
| Reports view / export | reports.view_financial / data.export | CSV formula neutralization |
| Sync status / retry / recover / diagnostics | sync.* | |
| Config sync status / refresh | settings.manage (and sync.view where used) | Access apply invalidates auth |
| Backup view/create/policy/verify/prune | backups.* | Restore UI uses backups.restore |
| Recovery inspect/prepare/authorize/cutover | recovery.* | Mutation gate in maintenance |
| Monitoring view / acknowledge | monitoring.view / acknowledge | Local incidents only |
| Support diagnostic export | support.export_diagnostics | Redacted allowlist |

## Desktop IPC

Every privileged `ipcMain.handle` must call `isTrustedIpcSender`. Preload exposes only named methods (see threat-model inventory). Authorization for business mutations is enforced again in stall-service, not in the renderer.

## Explicit non-grants

| Principal | Does **not** automatically receive |
|-----------|-------------------------------------|
| Platform administrator | Financial reporting, staff impersonation, backup ciphertext, local sessions |
| Cloud Clerk owner | Local staff session, device private keys |
| Cashier profile (default) | corrections, reverse, restore, support export, staff.manage |
| LAN private IP / localhost | Authentication by itself |

## Authorization freshness

- Web: current membership resolved server-side per request; do not trust client UI state.
- Local: session idle/absolute expiry + access snapshot age (ADR 0013); permission refresh updates capabilities mid-session.
- Host cloud: revoked/retired devices rejected at apply/commit boundaries in SECURITY DEFINER RPCs.
- Commands: `authorizeForCommand` runs inside the mutation path; do not rely only on earlier middleware for long operations.
