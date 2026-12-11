import { prisma } from "@/lib/db/prisma";

export interface RateLimitCheckResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Checks per-IP and per-loginId failed login density using PostgreSQL LoginAttempt logs.
 * Works consistently across Vercel serverless instances without requiring external Redis.
 */
export async function checkLoginRateLimit(
  loginId: string,
  ipAddress: string,
  windowMinutes = 15,
  maxIpAttempts = 20
): Promise<RateLimitCheckResult> {
  const windowStart = new Date(Date.now() - windowMinutes * 60 * 1000);

  const [ipFailures, userRecord] = await Promise.all([
    prisma.loginAttempt.count({
      where: {
        ipAddress,
        success: false,
        createdAt: { gte: windowStart },
      },
    }),
    prisma.user.findUnique({
      where: { loginId },
      select: { lockedUntil: true },
    }),
  ]);

  if (ipFailures >= maxIpAttempts) {
    return {
      allowed: false,
      retryAfterSeconds: windowMinutes * 60,
    };
  }

  if (userRecord?.lockedUntil && userRecord.lockedUntil > new Date()) {
    const remainingMs = userRecord.lockedUntil.getTime() - Date.now();
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}
