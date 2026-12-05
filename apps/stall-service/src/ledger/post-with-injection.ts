/**
 * Thin wrapper so Phase 42 can inject failures before ledger writes.
 * Financial commands import this instead of postLedgerEntries from @polivo/db-local.
 */

import { postLedgerEntries as postLedgerEntriesInner } from "@polivo/db-local";

import { maybeInjectFailure } from "../testing/failure-injection.js";

type PostLedgerEntriesFn = typeof postLedgerEntriesInner;

export const postLedgerEntries: PostLedgerEntriesFn = ((tx, input) => {
  maybeInjectFailure("before_ledger");
  return postLedgerEntriesInner(tx, input);
}) as PostLedgerEntriesFn;
