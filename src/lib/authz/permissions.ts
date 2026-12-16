import {
  ConfidentialEntityType,
  ConfidentialityLevel,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";

export class AuthorizationError extends Error {
  readonly code: "FORBIDDEN" | "NOT_FOUND";

  constructor(
    message = "You do not have permission to perform this action.",
    code: "FORBIDDEN" | "NOT_FOUND" = "FORBIDDEN"
  ) {
    super(message);
    this.name = "AuthorizationError";
    this.code = code;
  }
}

export interface PermissionOverrideInput {
  code: string;
  granted: boolean;
}

/**
 * Pure permission resolver: combines role permissions with per-user allow/deny overrides.
 * Explicit `granted: false` always overrides any role grant.
 */
export function resolveEffectivePermissions(
  rolePermissionCodes: string[],
  overrides: PermissionOverrideInput[]
): Set<string> {
  const effective = new Set<string>(rolePermissionCodes);

  for (const ov of overrides) {
    if (ov.granted) {
      effective.add(ov.code);
    }
  }
  for (const ov of overrides) {
    if (!ov.granted) {
      effective.delete(ov.code);
    }
  }

  return effective;
}

export function hasRole(actor: AuthenticatedActor, roleCode: string): boolean {
  return actor.roles.includes(roleCode);
}

export function hasPermission(
  actor: AuthenticatedActor,
  permissionCode: string
): boolean {
  return actor.permissions.has(permissionCode);
}

export function assertPermission(
  actor: AuthenticatedActor,
  permissionCode: string
): void {
  if (!hasPermission(actor, permissionCode)) {
    throw new AuthorizationError(
      `Missing required permission: ${permissionCode}`,
      "FORBIDDEN"
    );
  }
}

export function isPrivilegedAdmin(actor: AuthenticatedActor): boolean {
  return hasRole(actor, "SUPER_ADMIN") || hasRole(actor, "ADMIN");
}

export function isCoordinatorRole(actor: AuthenticatedActor): boolean {
  return (
    hasRole(actor, "SUPER_ADMIN") ||
    hasRole(actor, "ADMIN") ||
    hasRole(actor, "ICC") ||
    hasRole(actor, "ICCA") ||
    hasRole(actor, "CN") ||
    hasRole(actor, "RC") ||
    hasRole(actor, "PROJECT_MANAGER")
  );
}

/**
 * Fetches all active entity IDs explicitly granted to the actor via ConfidentialAccessGrant.
 */
export async function getGrantedConfidentialEntityIds(
  actor: AuthenticatedActor,
  entityType: ConfidentialEntityType
): Promise<string[]> {
  if (hasRole(actor, "SUPER_ADMIN")) {
    return [];
  }
  const now = new Date();
  const grants = await prisma.confidentialAccessGrant.findMany({
    where: {
      entityType,
      revokedAt: null,
      canView: true,
      AND: [
        {
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        {
          OR: [
            { granteeUserId: actor.userId },
            actor.roleIds.length > 0
              ? { granteeRoleId: { in: actor.roleIds } }
              : { id: "00000000-0000-0000-0000-000000000000" },
          ],
        },
      ],
    },
    select: { entityId: true },
  });

  return Array.from(new Set(grants.map((g) => g.entityId)));
}

/**
 * Checks whether an actor can access a record with a given confidentiality level.
 * CONFIDENTIAL and HIGHLY_CONFIDENTIAL require creator/owner status, Super Admin
 * (for CONFIDENTIAL), or an active explicit ConfidentialAccessGrant.
 */
export async function canAccessConfidentialRecord(params: {
  actor: AuthenticatedActor;
  entityType: ConfidentialEntityType;
  entityId: string;
  confidentiality: ConfidentialityLevel;
  ownerOrCreatorIds?: string[];
  requiredAction?: "view" | "edit" | "export";
}): Promise<boolean> {
  const {
    actor,
    entityType,
    entityId,
    confidentiality,
    ownerOrCreatorIds = [],
    requiredAction = "view",
  } = params;

  if (confidentiality === "GENERAL" || confidentiality === "INTERNAL") {
    return true;
  }

  if (ownerOrCreatorIds.includes(actor.userId)) {
    return true;
  }

  if (confidentiality === "CONFIDENTIAL" && hasRole(actor, "SUPER_ADMIN")) {
    return true;
  }

  const now = new Date();
  const actionFilter: Prisma.ConfidentialAccessGrantWhereInput =
    requiredAction === "edit"
      ? { canEdit: true }
      : requiredAction === "export"
        ? { canExport: true }
        : { canView: true };

  const grant = await prisma.confidentialAccessGrant.findFirst({
    where: {
      entityType,
      entityId,
      revokedAt: null,
      AND: [
        {
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        {
          OR: [
            { granteeUserId: actor.userId },
            actor.roleIds.length > 0
              ? { granteeRoleId: { in: actor.roleIds } }
              : { id: "00000000-0000-0000-0000-000000000000" },
          ],
        },
      ],
      ...actionFilter,
    },
    select: { id: true },
  });

  return grant !== null;
}

/**
 * Generates a Prisma WHERE clause enforcing confidentiality + assignment scope
 * at the database query level for Survey listings, dashboards, and search.
 */
export function buildSurveyScopeWhere(
  actor: AuthenticatedActor,
  grantedSurveyIds: string[] = []
): Prisma.SurveyWhereInput {
  const base: Prisma.SurveyWhereInput = { deletedAt: null };

  if (hasRole(actor, "SUPER_ADMIN")) {
    return base;
  }

  const confidentialityClause: Prisma.SurveyWhereInput = {
    OR: [
      { confidentiality: { in: ["GENERAL", "INTERNAL"] } },
      { ownerId: actor.userId },
      { createdById: actor.userId },
      ...(grantedSurveyIds.length > 0
        ? [{ id: { in: grantedSurveyIds } }]
        : []),
    ],
  };

  const isGlobalViewer =
    isCoordinatorRole(actor) || hasRole(actor, "MANAGEMENT_VIEWER");

  if (isGlobalViewer) {
    return { ...base, ...confidentialityClause };
  }

  return {
    ...base,
    AND: [
      {
        OR: [
          { ownerId: actor.userId },
          { createdById: actor.userId },
          { assignments: { some: { userId: actor.userId } } },
          { confidentiality: "GENERAL" },
          ...(grantedSurveyIds.length > 0
            ? [{ id: { in: grantedSurveyIds } }]
            : []),
        ],
      },
      confidentialityClause,
    ],
  };
}

/**
 * Generates a Prisma WHERE clause enforcing Task access scope at query time.
 */
export function buildTaskScopeWhere(
  actor: AuthenticatedActor,
  grantedTaskIds: string[] = []
): Prisma.TaskWhereInput {
  const base: Prisma.TaskWhereInput = { archivedAt: null };

  if (hasRole(actor, "SUPER_ADMIN")) {
    return base;
  }

  const confidentialityClause: Prisma.TaskWhereInput = {
    OR: [
      { confidentiality: { in: ["GENERAL", "INTERNAL"] } },
      { createdById: actor.userId },
      { assignments: { some: { userId: actor.userId } } },
      ...(grantedTaskIds.length > 0 ? [{ id: { in: grantedTaskIds } }] : []),
    ],
  };

  const isGlobalViewer =
    hasRole(actor, "ADMIN") ||
    hasRole(actor, "ICC") ||
    hasRole(actor, "ICCA") ||
    hasRole(actor, "MANAGEMENT_VIEWER");

  if (isGlobalViewer) {
    return { ...base, ...confidentialityClause };
  }

  return {
    ...base,
    AND: [
      {
        OR: [
          { createdById: actor.userId },
          { assignments: { some: { userId: actor.userId } } },
          ...(grantedTaskIds.length > 0 ? [{ id: { in: grantedTaskIds } }] : []),
          ...(isCoordinatorRole(actor)
            ? [
                {
                  survey: {
                    OR: [
                      { ownerId: actor.userId },
                      { assignments: { some: { userId: actor.userId } } },
                    ],
                  },
                },
              ]
            : []),
        ],
      },
      confidentialityClause,
    ],
  };
}
