import { prisma } from "@/lib/db/prisma";

export const APP_CONFIG_DEFAULTS = {
  sessionIdleMinutes: Number(process.env.SESSION_IDLE_MINUTES ?? 30),
  sessionAbsoluteHours: Number(process.env.SESSION_ABSOLUTE_HOURS ?? 12),
  maxFailedLogins: 5,
  lockoutMinutes: 15,
  defaultCurrency: "USD",
  dueSoonDays: 2,
  staleTaskDays: 5,
} as const;

export interface SecurityPolicyConfig {
  sessionIdleMinutes: number;
  sessionAbsoluteHours: number;
  maxFailedLogins: number;
  lockoutMinutes: number;
}

function toPositiveInt(value: unknown, fallback: number): number {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : fallback;
}

let cachedPolicy: { value: SecurityPolicyConfig; expiresAt: number } | null = null;
const POLICY_TTL_MS = 60_000;

export function invalidateSecurityPolicyCache(): void {
  cachedPolicy = null;
}

export async function getSecurityPolicyConfig(): Promise<SecurityPolicyConfig> {
  const now = Date.now();
  if (cachedPolicy && cachedPolicy.expiresAt > now) {
    return cachedPolicy.value;
  }

  const rows = await prisma.systemConfig.findMany({
    where: {
      key: {
        in: [
          "security.sessionIdleMinutes",
          "security.sessionAbsoluteHours",
          "security.maxFailedLogins",
          "security.lockoutMinutes",
        ],
      },
    },
  });

  const map = new Map(rows.map((r) => [r.key, r.value]));

  const value: SecurityPolicyConfig = {
    sessionIdleMinutes: toPositiveInt(
      map.get("security.sessionIdleMinutes"),
      APP_CONFIG_DEFAULTS.sessionIdleMinutes
    ),
    sessionAbsoluteHours: toPositiveInt(
      map.get("security.sessionAbsoluteHours"),
      APP_CONFIG_DEFAULTS.sessionAbsoluteHours
    ),
    maxFailedLogins: toPositiveInt(
      map.get("security.maxFailedLogins"),
      APP_CONFIG_DEFAULTS.maxFailedLogins
    ),
    lockoutMinutes: toPositiveInt(
      map.get("security.lockoutMinutes"),
      APP_CONFIG_DEFAULTS.lockoutMinutes
    ),
  };

  cachedPolicy = { value, expiresAt: now + POLICY_TTL_MS };
  return value;
}
