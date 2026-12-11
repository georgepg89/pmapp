import crypto from "node:crypto";
import { cookies } from "next/headers";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSecurityPolicyConfig } from "@/lib/config/env";
import { resolveEffectivePermissions } from "@/lib/authz/permissions";

import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";

export { SESSION_COOKIE_NAME };

export interface AuthenticatedActor {
  sessionId: string;
  userId: string;
  loginId: string;
  email: string;
  fullName: string;
  jobTitle: string | null;
  department: string | null;
  mustChangePassword: boolean;
  roles: string[];
  roleIds: string[];
  permissions: Set<string>;
}

export class AuthenticationError extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "AuthenticationError";
  }
}

export function hashSessionToken(rawToken: string): string {
  const pepper = process.env.SESSION_SECRET ?? "";
  return crypto
    .createHash("sha256")
    .update(`${rawToken}:${pepper}`)
    .digest("hex");
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export async function createUserSession(
  userId: string,
  meta: { ipAddress?: string | null; userAgent?: string | null }
): Promise<{ rawToken: string; expiresAt: Date }> {
  const policy = await getSecurityPolicyConfig();
  const now = Date.now();
  const expiresAt = new Date(now + policy.sessionAbsoluteHours * 60 * 60 * 1000);
  const idleExpiresAt = new Date(now + policy.sessionIdleMinutes * 60 * 1000);

  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);

  await prisma.session.create({
    data: {
      userId,
      tokenHash,
      ipAddress: meta.ipAddress ?? null,
      userAgent: meta.userAgent ? meta.userAgent.slice(0, 500) : null,
      expiresAt,
      idleExpiresAt,
    },
  });

  return { rawToken, expiresAt };
}

export async function setSessionCookie(rawToken: string, expiresAt: Date): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function revokeSessionById(sessionId: string): Promise<void> {
  await prisma.session.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllUserSessions(
  userId: string,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma;
  await client.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/**
 * Validates the HTTP-only session cookie against PostgreSQL, enforces active status
 * and idle/absolute timeouts, and resolves effective RBAC permissions.
 */
export async function getCurrentActor(): Promise<AuthenticatedActor | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          rolesAssigned: {
            include: {
              role: {
                include: {
                  permissions: {
                    include: { permission: true },
                  },
                },
              },
            },
          },
          permissionOverrides: {
            include: { permission: true },
          },
        },
      },
    },
  });

  if (!session) return null;

  const isExpired =
    session.revokedAt !== null ||
    session.expiresAt <= now ||
    session.idleExpiresAt <= now ||
    !session.user.isActive;

  if (isExpired) {
    if (session.revokedAt === null) {
      await revokeSessionById(session.id);
    }
    return null;
  }

  // Slide idle expiration forward when more than 2 minutes have elapsed since last slide
  const policy = await getSecurityPolicyConfig();
  const nextIdle = new Date(now.getTime() + policy.sessionIdleMinutes * 60 * 1000);
  if (nextIdle.getTime() - session.idleExpiresAt.getTime() > 2 * 60 * 1000) {
    await prisma.session.update({
      where: { id: session.id },
      data: { idleExpiresAt: nextIdle },
    });
  }

  const activeRoles = session.user.rolesAssigned
    .map((ur) => ur.role)
    .filter((r) => r.isActive);

  const permissions = resolveEffectivePermissions(
    activeRoles.flatMap((r) => r.permissions.map((rp) => rp.permission.code)),
    session.user.permissionOverrides.map((ov) => ({
      code: ov.permission.code,
      granted: ov.granted,
    }))
  );

  return {
    sessionId: session.id,
    userId: session.user.id,
    loginId: session.user.loginId,
    email: session.user.email,
    fullName: session.user.fullName,
    jobTitle: session.user.jobTitle,
    department: session.user.department,
    mustChangePassword: session.user.mustChangePassword,
    roles: activeRoles.map((r) => r.code),
    roleIds: activeRoles.map((r) => r.id),
    permissions,
  };
}

export async function requireSession(): Promise<AuthenticatedActor> {
  const actor = await getCurrentActor();
  if (!actor) {
    throw new AuthenticationError("Your session is invalid or has expired.");
  }
  return actor;
}
