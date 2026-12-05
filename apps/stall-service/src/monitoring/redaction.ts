const SENSITIVE_KEY =
  /(password|passwd|pin|secret|token|authorization|cookie|credential|private[_-]?key|recovery[_-]?key|api[_-]?key|session)/i;

const SECRET_VALUE_PATTERNS: RegExp[] = [
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
  /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
  /sk_(live|test)_[A-Za-z0-9]+/gi,
  /X-Amz-Signature=[A-Fa-f0-9]+/gi,
  /[?&](token|signature|sig|key|password)=[^&\s]+/gi,
];

const MAX_STRING_LENGTH = 2_048;
const MAX_DEPTH = 8;

export const SUPPORT_DIAGNOSTIC_EXCLUDED = [
  "passwords",
  "pins",
  "session_tokens",
  "authorization_headers",
  "cookies",
  "clerk_tokens",
  "device_private_keys",
  "enrollment_grants",
  "recovery_keys",
  "recovery_passphrases",
  "signed_storage_urls",
  "database_connection_strings",
  "provider_credentials",
  "raw_request_response_bodies",
  "sql_bind_values",
  "farmer_buyer_names_phones_addresses",
  "bill_line_items",
  "bank_details",
  "cheque_numbers",
  "raw_local_database_files",
  "full_environment_dumps",
  "process_memory_dumps",
] as const;

export function sanitizeControlCharacters(input: string): string {
  // eslint-disable-next-line no-control-regex -- intentional control-char strip
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

export function boundMessage(input: string, max = MAX_STRING_LENGTH): string {
  const cleaned = sanitizeControlCharacters(input);
  if (cleaned.length <= max) {
    return cleaned;
  }
  return `${cleaned.slice(0, max)}…[truncated]`;
}

export function sanitizeUrlLike(input: string): string {
  let out = input;
  for (const pattern of SECRET_VALUE_PATTERNS) {
    out = out.replace(pattern, "[redacted]");
  }
  // Filesystem paths only — do not rewrite https:// URLs after query redaction.
  out = out.replace(/(?:[A-Za-z]:\\|\\\\)[^\s"']+/g, "[path-redacted]");
  out = out.replace(/(?<![A-Za-z0-9])\/(?:Users|home|var|tmp|opt)\/[^\s"']+/g, "[path-redacted]");
  return boundMessage(out);
}

export function redactSensitiveValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    return "[depth-limited]";
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === "string") {
    return sanitizeUrlLike(value);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 100).map((item) => redactSensitiveValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY.test(key)) {
        out[key] = "[redacted]";
      } else {
        out[key] = redactSensitiveValue(nested, depth + 1);
      }
    }
    return out;
  }
  return "[unsupported]";
}

export function assertNoFakeSecrets(serialized: string, markers: readonly string[]): void {
  for (const marker of markers) {
    if (serialized.includes(marker)) {
      throw new Error(`Diagnostic output leaked forbidden marker: ${marker}`);
    }
  }
}
