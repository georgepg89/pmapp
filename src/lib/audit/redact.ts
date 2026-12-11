const SENSITIVE_KEY_PATTERN =
  /password|token|secret|hash|authorization|cookie|apiKey|privateKey/i;

/**
 * Recursively strips secret fields before storing audit payloads in ActivityLog.
 */
export function redactAuditPayload(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactAuditPayload(item, depth + 1));
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = redactAuditPayload(val, depth + 1);
      }
    }
    return out;
  }

  return value;
}
