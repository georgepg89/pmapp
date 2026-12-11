import { describe, expect, it } from "vitest";
import { redactAuditPayload } from "@/lib/audit/redact";

describe("Audit log secret redaction", () => {
  it("redacts passwords, tokens, hashes, and nested secret keys", () => {
    const redacted = redactAuditPayload({
      loginId: "EMP-100",
      password: "PlainSecretPassword!1",
      passwordHash: "$argon2id$abc",
      nested: {
        authorization: "Bearer xyz",
        sessionToken: "raw-token",
        safeNote: "Survey site checked",
      },
      items: [{ apiKey: "12345", title: "Public item" }],
    }) as Record<string, unknown>;

    expect(redacted.loginId).toBe("EMP-100");
    expect(redacted.password).toBe("[REDACTED]");
    expect(redacted.passwordHash).toBe("[REDACTED]");

    const nested = redacted.nested as Record<string, unknown>;
    expect(nested.authorization).toBe("[REDACTED]");
    expect(nested.sessionToken).toBe("[REDACTED]");
    expect(nested.safeNote).toBe("Survey site checked");

    const items = redacted.items as Array<Record<string, unknown>>;
    expect(items[0]?.apiKey).toBe("[REDACTED]");
    expect(items[0]?.title).toBe("Public item");
  });
});
