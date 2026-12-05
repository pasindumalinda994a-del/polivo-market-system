# Phase 43K — Returned stock contracts

Returned lots extend migration `025` `return_lots`. Migration `026` relaxes zero-only resale/disposal CHECKs and adds movement/disposal shells.

## Quantity

`Available = Received - Valid Resold - Valid Disposed`

## Presentation (derived)

Available, Partially Resold, Partially Disposed, Exhausted, Restricted, Cost Basis Unresolved.

## APIs

- `GET /returns/lots`
- `GET /returns/lots/:returnLotId`

Cost basis remains `undetermined` until Decision 06. Do not treat missing basis as zero.
