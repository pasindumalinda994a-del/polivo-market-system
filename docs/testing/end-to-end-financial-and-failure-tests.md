# End-to-end financial and failure tests (Phase 42)

Guide: [`../implementation/42-end-to-end-financial-and-failure-tests.md`](../implementation/42-end-to-end-financial-and-failure-tests.md).

## Inventory (starting point)

| Area | Status |
| ---- | ------ |
| Approved financial ADRs | 0003, 0005, 0014–0019 accepted; trader cheques 0006 Proposed only |
| Domain / contracts unit math | Present (`packages/domain`, `packages/contracts`) |
| Stall-service financial integration | Present under `tests/integration/stall-service.*.test.ts` (real SQLite) |
| Cloud RLS / ingest | `pnpm test:db-cloud` (disposable / embedded) |
| Sync worker | Unit tests with mocked transport; live enrolled-host PENDING |
| Backup / recovery | Unit + Phase 42 disposable crypto/snapshot/gate tests; live drills PENDING |
| Desktop / web E2E | Smoke only — keyboard billing Playwright **Not run** (no renderer-only fake pass) |
| Phase 41 security denials | Reused; live Clerk/DPAPI/LAN PENDING |

## How to run

```powershell
pnpm test:phase42:fast
pnpm test:phase42:integration
pnpm test:phase42
```

CI `quality-and-build` runs `pnpm test:coverage` (includes oracle) and `pnpm test:phase42`.

## Result categories

- **Passed** — automated evidence in this repo’s CI/local run
- **Failed** — must fix before claiming suite complete
- **Blocked by prerequisite** — missing credentials/hardware/policy
- **Not run** — not executed in this verification
- **Not applicable** — with explanation (e.g. unsupported workflow)

Distinguish **safety behavior verified** (guard rejected) from **successful operation verified**.

## Test matrix (summary)

| Scenario ID | Layer | Expected | Result |
| ----------- | ----- | -------- | ------ |
| P42-ORACLE-HAND | financial-oracle | Hand-calculated 100kg@250, bands, weights | See phase-42-results |
| P42-ORACLE-GEN | financial-oracle | Seeded sequences non-negative | See phase-42-results |
| P42-MARKET-DAY | integration | Oracle balances after openings/sales/pay/cheque | See phase-42-results |
| P42-HIST-COMMISSION | integration | Snapshot unchanged after policy change | See phase-42-results |
| P42-FI-* | integration | Pre-commit points leave no partial sale | See phase-42-results |
| P42-FI-POST | integration | Post-commit response loss recovers idempotently | See phase-42-results |
| P42-CX-IDEM | integration | Concurrent same key → one effect | See phase-42-results |
| P42-CX-MISMATCH | integration | Same key different payload → 409 | See phase-42-results |
| P42-CX-DISTINCT | integration | Different keys identical amounts → two sales | See phase-42-results |
| P42-CRASH-TX | integration | Subprocess exit before commit → no row | See phase-42-results |
| P42-BACKUP-CRYPTO | integration | Wrong key / wrong stall rejected; good open | See phase-42-results |
| P42-RECOVERY-GATE | integration | Empty recovery root allows writes (gate present) | See phase-42-results |
| P42-SYNC-LIVE | live | Local↔cloud parity at quiesced boundary | Not run / PENDING |
| P42-DESKTOP-KB | e2e | Keyboard billing via preload+service | Not run |
| P42-PRINT-PHYS | ops | Physical printer acceptance | Not run |
| P42-LAN-2PC | ops | Two-PC LAN | Not run |
| P42-HOST-REPLACE | ops | Replacement-host drill C/D | Not run / PENDING |

Full operator steps: [operator-acceptance-phase-42.md](./operator-acceptance-phase-42.md).  
Reference math: [financial-reference-scenarios.md](./financial-reference-scenarios.md).  
Evidence: [phase-42-results.md](./phase-42-results.md).
