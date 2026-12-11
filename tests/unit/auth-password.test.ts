import { describe, expect, it } from "vitest";
import {
  hashPassword,
  passwordPolicySchema,
  verifyPassword,
} from "@/lib/auth/password";

describe("Password hashing & policy", () => {
  it("hashes with Argon2id and verifies matching password", async () => {
    const plain = "StrongSiteOps#2026!";
    const digest = await hashPassword(plain);

    expect(digest.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(digest, plain)).toBe(true);
    expect(await verifyPassword(digest, "WrongPassword#2026!")).toBe(false);
  });

  it("returns false cleanly when storedHash is null or undefined", async () => {
    expect(await verifyPassword(null, "AnyPassword#1234")).toBe(false);
    expect(await verifyPassword(undefined, "AnyPassword#1234")).toBe(false);
  });

  it("enforces strong password complexity rules", () => {
    expect(passwordPolicySchema.safeParse("short").success).toBe(false);
    expect(passwordPolicySchema.safeParse("alllowercase1234!").success).toBe(false);
    expect(passwordPolicySchema.safeParse("NoNumbersHere!!").success).toBe(false);
    expect(passwordPolicySchema.safeParse("NoSpecialChar123").success).toBe(false);
    expect(passwordPolicySchema.safeParse("ValidComplex#2026").success).toBe(true);
  });
});
