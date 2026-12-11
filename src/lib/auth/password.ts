import { hash, verify } from "@node-rs/argon2";
import { z } from "zod";

const ARGON2ID_OPTIONS = {
  algorithm: 2 as const, // Argon2id
  memoryCost: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 1,
};

// Precomputed valid Argon2id hash used when loginId does not exist so timing remains uniform.
const DUMMY_PASSWORD_HASH =
  "$argon2id$v=19$m=65536,t=3,p=1$c29tZXNhbHRmb3JkdW1teQ$q2Q5iH5f7gM6V/3qX8r0l9N1J6uT4sY2aZ8xV0wK1yE";

export const passwordPolicySchema = z
  .string()
  .min(12, "Password must be at least 12 characters long")
  .max(128, "Password must not exceed 128 characters")
  .regex(/[A-Z]/, "Password must include at least one uppercase letter")
  .regex(/[a-z]/, "Password must include at least one lowercase letter")
  .regex(/[0-9]/, "Password must include at least one digit")
  .regex(/[^A-Za-z0-9]/, "Password must include at least one special character");

export async function hashPassword(plainText: string): Promise<string> {
  return hash(plainText, ARGON2ID_OPTIONS);
}

export async function verifyPassword(
  storedHash: string | null | undefined,
  candidate: string
): Promise<boolean> {
  const target = storedHash && storedHash.startsWith("$argon2") ? storedHash : DUMMY_PASSWORD_HASH;
  try {
    const matched = await verify(target, candidate);
    return Boolean(storedHash) && matched;
  } catch {
    return false;
  }
}
