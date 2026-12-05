import type { ReconciliationCloudClient, ReconcileSigner } from "../sync/reconciliation/cloud-client.js";

export type RecoveryCloudBoundary = {
  committedCursor: number | null;
  sourceStreamId: string | null;
  streamGeneration: number | null;
  hasEventsBeyondCandidate: boolean;
  conflictingEventIds: string[];
  cloudMaxFarmerBill: number | null;
  cloudMaxTraderBill: number | null;
  cloudMaxPaymentRef: number | null;
};

/**
 * Load cloud issuance maxima (+ optional sync progress) for recovery assess.
 * Numbering RPC failure → null maxima (missing_cloud). Empty stall → 0 maxima.
 */
export function createRecoveryCloudBoundaryFetcher(input: {
  cloudClient: ReconciliationCloudClient | null;
  signer: ReconcileSigner | null;
}): () => Promise<RecoveryCloudBoundary | null> {
  return async () => {
    if (!input.cloudClient) {
      return null;
    }

    const numbering = await input.cloudClient.getNumberingBoundary();
    if (!numbering.ok) {
      return {
        committedCursor: null,
        sourceStreamId: null,
        streamGeneration: null,
        hasEventsBeyondCandidate: false,
        conflictingEventIds: [],
        cloudMaxFarmerBill: null,
        cloudMaxTraderBill: null,
        cloudMaxPaymentRef: null,
      };
    }

    let committedCursor: number | null = null;
    let sourceStreamId: string | null = null;
    let streamGeneration: number | null = null;
    try {
      const identity = input.signer?.loadIdentity();
      if (identity) {
        sourceStreamId = identity.installationId;
        const progress = await input.cloudClient.getProgress({
          sourceStreamId: identity.installationId,
        });
        if (progress.ok) {
          committedCursor = Number(progress.progress.committedCursor);
          if (!Number.isFinite(committedCursor)) {
            committedCursor = null;
          }
          streamGeneration = progress.progress.streamGeneration;
          sourceStreamId = progress.progress.sourceStreamId;
        }
      }
    } catch {
      // Progress is best-effort; numbering maxima still usable.
    }

    return {
      committedCursor,
      sourceStreamId,
      streamGeneration,
      hasEventsBeyondCandidate: false,
      conflictingEventIds: [],
      cloudMaxFarmerBill: numbering.boundary.maxFarmerBillNumber,
      cloudMaxTraderBill: numbering.boundary.maxTraderBillNumber,
      cloudMaxPaymentRef: numbering.boundary.maxPaymentReferenceNumber,
    };
  };
}
