import { randomBytes } from "node:crypto";

import type { SecureStorageAdapter } from "../security/secure-storage.js";

const RECOVERY_KEY_REF_PREFIX = "backup-recovery-key";

export type StoredRecoveryKey = {
  recoveryKeyId: string;
  recoveryKeyVersion: number;
  passphrase: string;
};

/**
 * Operational unwrap material in secure storage.
 * Passphrase-based recovery remains independently usable after host Windows-account loss
 * when the operator retains the passphrase (custody procedure still pending approval).
 */
export function loadOrCreateDevRecoveryKey(input: {
  secureStorage: SecureStorageAdapter;
  recoveryKeyId: string;
  recoveryKeyVersion?: number;
}): StoredRecoveryKey {
  const version = input.recoveryKeyVersion ?? 1;
  const credentialRef = `${RECOVERY_KEY_REF_PREFIX}-${input.recoveryKeyId}-v${version}`;
  const existing = input.secureStorage.getSecret(credentialRef);
  if (existing) {
    return {
      recoveryKeyId: input.recoveryKeyId,
      recoveryKeyVersion: version,
      passphrase: existing,
    };
  }
  const passphrase = randomBytes(32).toString("base64url");
  input.secureStorage.setSecret(credentialRef, passphrase);
  return {
    recoveryKeyId: input.recoveryKeyId,
    recoveryKeyVersion: version,
    passphrase,
  };
}

export function recoveryKeyCredentialRef(recoveryKeyId: string, version: number): string {
  return `${RECOVERY_KEY_REF_PREFIX}-${recoveryKeyId}-v${version}`;
}
