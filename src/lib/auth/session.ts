import crypto from "node:crypto";
import { cache } from "react";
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

const PERSISTENT_SESSION_DAYS = 30;

export async function createUserSession(
  userId: string,
  meta: { ipAddress?: string | null; userAgent?: string | null; rememberMe?: boolean }
): Promise<{ rawToken: string; expiresAt: Date }> {
  const policy = await getSecurityPolicyConfig();
  const now = Date.now();
  const isPersistent = meta.rememberMe === true;
  const expiresAt = isPersistent
    ? new Date(now + PERSISTENT_SESSION_DAYS * 24 * 60 * 60 * 1000)
    : new Date(now + policy.sessionAbsoluteHours * 60 * 60 * 1000);
  const idleExpiresAt = isPersistent
    ? expiresAt
    : new Date(now + policy.sessionIdleMinutes * 60 * 1000);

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
  const maxAge = Math.max(60, Math.floor((expiresAt.getTime() - Date.now()) / 1000));
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    maxAge,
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

interface SessionLookupRow {
  sessionId: string;
  expiresAt: Date;
  idleExpiresAt: Date;
  revokedAt: Date | null;
  userId: string;
  loginId: string;
  email: string;
  fullName: string;
  jobTitle: string | null;
  department: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  roleCodes: string[] | null;
  roleIds: string[] | null;
  rolePermissionCodes: string[] | null;
  allowedOverrideCodes: string[] | null;
  deniedOverrideCodes: string[] | null;
}

/**
 * Validates the HTTP-only session cookie in a SINGLE PostgreSQL round-trip and
 * memoizes the result per React server request using React.cache().
 */
export const getCurrentActor = cache(async (): Promise<AuthenticatedActor | null> => {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  const rows = await prisma.$queryRaw<SessionLookupRow[]>`
    SELECT
      s."id"::text AS "sessionId",
      s."expiresAt",
      s."idleExpiresAt",
      s."revokedAt",
      u."id"::text AS "userId",
      u."loginId",
      u."email",
      u."fullName",
      u."jobTitle",
      u."department",
      u."isActive",
      u."mustChangePassword",
      COALESCE(
        (
          SELECT array_agg(DISTINCT r."code")
          FROM "UserRole" ur
          JOIN "Role" r ON r."id" = ur."roleId" AND r."isActive" = true
          WHERE ur."userId" = u."id"
        ),
        ARRAY[]::text[]
      ) AS "roleCodes",
      COALESCE(
        (
          SELECT array_agg(DISTINCT r."id"::text)
          FROM "UserRole" ur
          JOIN "Role" r ON r."id" = ur."roleId" AND r."isActive" = true
          WHERE ur."userId" = u."id"
        ),
        ARRAY[]::text[]
      ) AS "roleIds",
      COALESCE(
        (
          SELECT array_agg(DISTINCT p."code")
          FROM "UserRole" ur
          JOIN "Role" r ON r."id" = ur."roleId" AND r."isActive" = true
          JOIN "RolePermission" rp ON rp."roleId" = r."id"
          JOIN "Permission" p ON p."id" = rp."permissionId"
          WHERE ur."userId" = u."id"
        ),
        ARRAY[]::text[]
      ) AS "rolePermissionCodes",
      COALESCE(
        (
          SELECT array_agg(DISTINCT p."code")
          FROM "UserPermissionOverride" upo
          JOIN "Permission" p ON p."id" = upo."permissionId"
          WHERE upo."userId" = u."id" AND upo."granted" = true
        ),
        ARRAY[]::text[]
      ) AS "allowedOverrideCodes",
      COALESCE(
        (
          SELECT array_agg(DISTINCT p."code")
          FROM "UserPermissionOverride" upo
          JOIN "Permission" p ON p."id" = upo."permissionId"
          WHERE upo."userId" = u."id" AND upo."granted" = false
        ),
        ARRAY[]::text[]
      ) AS "deniedOverrideCodes"
    FROM "Session" s
    JOIN "User" u ON u."id" = s."userId"
    WHERE s."tokenHash" = ${tokenHash}
    LIMIT 1
  `;

  const row = rows[0];
  if (!row) return null;

  const expiresAt = new Date(row.expiresAt);
  const idleExpiresAt = new Date(row.idleExpiresAt);

  const isExpired =
    row.revokedAt !== null ||
    expiresAt <= now ||
    idleExpiresAt <= now ||
    !row.isActive;

  if (isExpired) {
    if (row.revokedAt === null) {
      await revokeSessionById(row.sessionId);
    }
    return null;
  }

  // Slide idle expiration only when > 5 minutes elapsed, using cached security policy
  const policy = await getSecurityPolicyConfig();
  const nextIdle = new Date(now.getTime() + policy.sessionIdleMinutes * 60 * 1000);
  if (nextIdle.getTime() - idleExpiresAt.getTime() > 5 * 60 * 1000) {
    void prisma.session
      .update({
        where: { id: row.sessionId },
        data: { idleExpiresAt: nextIdle },
      })
      .catch(() => {});
  }

  const overrides = [
    ...(row.allowedOverrideCodes ?? []).map((code) => ({ code, granted: true })),
    ...(row.deniedOverrideCodes ?? []).map((code) => ({ code, granted: false })),
  ];

  const permissions = resolveEffectivePermissions(
    row.rolePermissionCodes ?? [],
    overrides
  );

  return {
    sessionId: row.sessionId,
    userId: row.userId,
    loginId: row.loginId,
    email: row.email,
    fullName: row.fullName,
    jobTitle: row.jobTitle,
    department: row.department,
    mustChangePassword: row.mustChangePassword,
    roles: row.roleCodes ?? [],
    roleIds: row.roleIds ?? [],
    permissions,
  };
});

export async function requireSession(): Promise<AuthenticatedActor> {
  const actor = await getCurrentActor();
  if (!actor) {
    throw new AuthenticationError("Your session is invalid or has expired.");
  }
  return actor;
}
