import { prisma } from "@/lib/db/prisma";
import {
  getSecurityPolicyConfig,
  invalidateSecurityPolicyCache,
} from "@/lib/config/env";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { checkLoginRateLimit } from "@/lib/auth/rate-limit";
import {
  AuthenticatedActor,
  createUserSession,
  revokeAllUserSessions,
  revokeSessionById,
} from "@/lib/auth/session";
import {
  assertPermission,
  AuthorizationError,
  hasRole,
} from "@/lib/authz/permissions";
import { recordActivityLog } from "@/lib/audit/logger";
import {
  DomainConflictError,
  DomainNotFoundError,
} from "@/lib/actions/result";

export interface RequestMetadata {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export type LoginResult =
  | {
      ok: true;
      rawToken: string;
      expiresAt: Date;
      mustChangePassword: boolean;
      userId: string;
    }
  | {
      ok: false;
      status: 401 | 429;
      message: string;
    };

/**
 * Authenticates an internal user by loginId + password.
 * Never reveals whether a loginId exists or whether an account is deactivated vs wrong password.
 */
export async function authenticateWithCredentials(
  loginId: string,
  password: string,
  meta: RequestMetadata,
  rememberMe = false
): Promise<LoginResult> {
  const ip = meta.ipAddress ?? "unknown";
  const rateCheck = await checkLoginRateLimit(loginId, ip);
  if (!rateCheck.allowed) {
    await prisma.loginAttempt.create({
      data: {
        loginIdAttempted: loginId,
        ipAddress: ip,
        success: false,
        failureReason: "RATE_LIMITED_OR_LOCKED",
      },
    });
    return {
      ok: false,
      status: 429,
      message: `Too many failed attempts. Please try again in ${Math.ceil(rateCheck.retryAfterSeconds / 60)} minute(s).`,
    };
  }

  const user = await prisma.user.findUnique({
    where: { loginId },
    select: {
      id: true,
      loginId: true,
      passwordHash: true,
      isActive: true,
      mustChangePassword: true,
      failedLoginAttempts: true,
    },
  });

  // Always run Argon2id verify to prevent timing oracle on loginId existence
  const passwordValid = await verifyPassword(user?.passwordHash, password);

  if (!user || !user.isActive || !passwordValid) {
    const policy = await getSecurityPolicyConfig();

    await prisma.loginAttempt.create({
      data: {
        loginIdAttempted: loginId,
        ipAddress: ip,
        success: false,
        failureReason: !user
          ? "UNKNOWN_ID"
          : !user.isActive
            ? "INACTIVE_ACCOUNT"
            : "INVALID_PASSWORD",
      },
    });

    if (user) {
      const nextFailures = user.failedLoginAttempts + 1;
      const shouldLock = nextFailures >= policy.maxFailedLogins;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextFailures,
          lockedUntil: shouldLock
            ? new Date(Date.now() + policy.lockoutMinutes * 60 * 1000)
            : undefined,
        },
      });
    }

    await recordActivityLog({
      userId: user?.id ?? null,
      action: "AUTH_LOGIN_FAILED",
      entityType: "User",
      entityId: user?.id ?? null,
      ipAddress: ip,
      userAgent: meta.userAgent,
      metadata: { loginIdAttempted: loginId },
    });

    return {
      ok: false,
      status: 401,
      message: "Invalid User ID or password.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    await tx.loginAttempt.create({
      data: {
        loginIdAttempted: loginId,
        ipAddress: ip,
        success: true,
      },
    });

    await recordActivityLog(
      {
        userId: user.id,
        action: "AUTH_LOGIN_SUCCESS",
        entityType: "User",
        entityId: user.id,
        ipAddress: ip,
        userAgent: meta.userAgent,
      },
      tx
    );
  });

  const session = await createUserSession(user.id, { ...meta, rememberMe });

  return {
    ok: true,
    rawToken: session.rawToken,
    expiresAt: session.expiresAt,
    mustChangePassword: user.mustChangePassword,
    userId: user.id,
  };
}

export async function logoutActor(
  actor: AuthenticatedActor,
  meta: RequestMetadata
): Promise<void> {
  await revokeSessionById(actor.sessionId);
  await recordActivityLog({
    userId: actor.userId,
    action: "AUTH_LOGOUT",
    entityType: "Session",
    entityId: actor.sessionId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });
}

export async function changeOwnPassword(
  actor: AuthenticatedActor,
  currentPassword: string,
  newPassword: string,
  meta: RequestMetadata
): Promise<{ rawToken: string; expiresAt: Date }> {
  const user = await prisma.user.findUnique({
    where: { id: actor.userId },
    select: { id: true, passwordHash: true, isActive: true },
  });

  if (!user || !user.isActive) {
    throw new DomainNotFoundError("Account not found.");
  }

  const valid = await verifyPassword(user.passwordHash, currentPassword);
  if (!valid) {
    throw new DomainConflictError("Current password is incorrect.");
  }

  const nextHash = await hashPassword(newPassword);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: actor.userId },
      data: {
        passwordHash: nextHash,
        mustChangePassword: false,
        passwordChangedAt: new Date(),
      },
    });

    await revokeAllUserSessions(actor.userId, tx);

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "USER_PASSWORD_CHANGED",
        entityType: "User",
        entityId: actor.userId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
      tx
    );
  });

  return createUserSession(actor.userId, meta);
}

export async function listUsers(actor: AuthenticatedActor) {
  assertPermission(actor, "users:view");

  return prisma.user.findMany({
    orderBy: [{ isActive: "desc" }, { fullName: "asc" }],
    select: {
      id: true,
      loginId: true,
      email: true,
      fullName: true,
      jobTitle: true,
      department: true,
      isActive: true,
      mustChangePassword: true,
      lastLoginAt: true,
      createdAt: true,
      rolesAssigned: {
        select: {
          role: {
            select: { id: true, code: true, name: true },
          },
        },
      },
      _count: {
        select: {
          taskAssignments: true,
          surveyAssignments: true,
        },
      },
    },
  });
}

export async function getUserAdminDetail(
  actor: AuthenticatedActor,
  targetUserId: string
) {
  assertPermission(actor, "users:view");

  const user = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: {
      id: true,
      loginId: true,
      email: true,
      fullName: true,
      jobTitle: true,
      department: true,
      isActive: true,
      mustChangePassword: true,
      lastLoginAt: true,
      passwordChangedAt: true,
      createdAt: true,
      rolesAssigned: {
        select: {
          roleId: true,
          role: { select: { id: true, code: true, name: true } },
        },
      },
      permissionOverrides: {
        select: {
          permissionId: true,
          granted: true,
          reason: true,
          permission: { select: { id: true, code: true, module: true } },
        },
      },
      taskAssignments: {
        take: 25,
        orderBy: { assignedAt: "desc" },
        select: {
          task: {
            select: {
              id: true,
              referenceNo: true,
              title: true,
              status: true,
              priority: true,
              dueDate: true,
            },
          },
        },
      },
    },
  });

  if (!user) {
    throw new DomainNotFoundError("User not found.");
  }

  return user;
}

export async function createUserAccount(
  actor: AuthenticatedActor,
  input: {
    loginId: string;
    email: string;
    fullName: string;
    jobTitle?: string;
    department?: string;
    initialPassword: string;
    roleIds: string[];
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "users:manage");

  const roles = await prisma.role.findMany({
    where: { id: { in: input.roleIds }, isActive: true },
    select: { id: true, code: true },
  });

  if (roles.length !== input.roleIds.length) {
    throw new DomainConflictError("One or more selected roles are invalid or inactive.");
  }

  const assignsSuperAdmin = roles.some((r) => r.code === "SUPER_ADMIN");
  if (assignsSuperAdmin && !hasRole(actor, "SUPER_ADMIN")) {
    throw new AuthorizationError(
      "Only a Super Administrator can assign the SUPER_ADMIN role."
    );
  }

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ loginId: input.loginId }, { email: input.email.toLowerCase() }],
    },
    select: { id: true, loginId: true, email: true },
  });

  if (existing) {
    throw new DomainConflictError(
      existing.loginId === input.loginId
        ? "A user with this User ID already exists."
        : "A user with this email already exists."
    );
  }

  const passwordHash = await hashPassword(input.initialPassword);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        loginId: input.loginId,
        email: input.email.toLowerCase(),
        fullName: input.fullName,
        jobTitle: input.jobTitle || null,
        department: input.department || null,
        passwordHash,
        isActive: true,
        mustChangePassword: true,
      },
      select: {
        id: true,
        loginId: true,
        email: true,
        fullName: true,
      },
    });

    await tx.userRole.createMany({
      data: roles.map((r) => ({
        userId: user.id,
        roleId: r.id,
        assignedById: actor.userId,
      })),
    });

    await tx.notificationPreference.create({
      data: { userId: user.id },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "ADMIN_USER_CREATED",
        entityType: "User",
        entityId: user.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        newValue: {
          loginId: user.loginId,
          email: user.email,
          fullName: user.fullName,
          roles: roles.map((r) => r.code),
        },
      },
      tx
    );

    return user;
  });

  return created;
}

export async function updateUserAccount(
  actor: AuthenticatedActor,
  input: {
    userId: string;
    email: string;
    fullName: string;
    jobTitle?: string;
    department?: string;
    isActive: boolean;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "users:manage");

  const target = await prisma.user.findUnique({
    where: { id: input.userId },
    include: {
      rolesAssigned: { include: { role: { select: { code: true } } } },
    },
  });

  if (!target) {
    throw new DomainNotFoundError("User not found.");
  }

  const targetIsSuperAdmin = target.rolesAssigned.some(
    (ur) => ur.role.code === "SUPER_ADMIN"
  );
  if (targetIsSuperAdmin && !hasRole(actor, "SUPER_ADMIN")) {
    throw new AuthorizationError(
      "Only a Super Administrator can modify a Super Administrator account."
    );
  }

  if (target.id === actor.userId && !input.isActive) {
    throw new DomainConflictError("You cannot deactivate your own active account.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: {
        email: input.email.toLowerCase(),
        fullName: input.fullName,
        jobTitle: input.jobTitle || null,
        department: input.department || null,
        isActive: input.isActive,
      },
    });

    if (!input.isActive && target.isActive) {
      await revokeAllUserSessions(target.id, tx);
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: input.isActive === target.isActive
          ? "ADMIN_USER_UPDATED"
          : input.isActive
            ? "ADMIN_USER_ACTIVATED"
            : "ADMIN_USER_DEACTIVATED",
        entityType: "User",
        entityId: target.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        previousValue: {
          email: target.email,
          fullName: target.fullName,
          jobTitle: target.jobTitle,
          department: target.department,
          isActive: target.isActive,
        },
        newValue: {
          email: input.email.toLowerCase(),
          fullName: input.fullName,
          jobTitle: input.jobTitle || null,
          department: input.department || null,
          isActive: input.isActive,
        },
      },
      tx
    );
  });
}

export async function adminResetUserPassword(
  actor: AuthenticatedActor,
  targetUserId: string,
  newPassword: string,
  meta: RequestMetadata
) {
  assertPermission(actor, "users:manage");

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    include: {
      rolesAssigned: { include: { role: { select: { code: true } } } },
    },
  });

  if (!target) {
    throw new DomainNotFoundError("User not found.");
  }

  const targetIsSuperAdmin = target.rolesAssigned.some(
    (ur) => ur.role.code === "SUPER_ADMIN"
  );
  if (targetIsSuperAdmin && !hasRole(actor, "SUPER_ADMIN")) {
    throw new AuthorizationError(
      "Only a Super Administrator can reset a Super Administrator password."
    );
  }

  const passwordHash = await hashPassword(newPassword);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: {
        passwordHash,
        mustChangePassword: true,
        failedLoginAttempts: 0,
        lockedUntil: null,
        passwordChangedAt: new Date(),
      },
    });

    await revokeAllUserSessions(target.id, tx);

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "ADMIN_PASSWORD_RESET",
        entityType: "User",
        entityId: target.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { targetLoginId: target.loginId },
      },
      tx
    );
  });
}

export async function assignUserRoles(
  actor: AuthenticatedActor,
  targetUserId: string,
  roleIds: string[],
  meta: RequestMetadata
) {
  assertPermission(actor, "permissions:manage");

  const [target, requestedRoles] = await Promise.all([
    prisma.user.findUnique({
      where: { id: targetUserId },
      include: { rolesAssigned: { include: { role: true } } },
    }),
    prisma.role.findMany({
      where: { id: { in: roleIds }, isActive: true },
    }),
  ]);

  if (!target) {
    throw new DomainNotFoundError("User not found.");
  }
  if (requestedRoles.length !== roleIds.length) {
    throw new DomainConflictError("One or more roles are invalid.");
  }

  const touchesSuperAdmin =
    target.rolesAssigned.some((ur) => ur.role.code === "SUPER_ADMIN") ||
    requestedRoles.some((r) => r.code === "SUPER_ADMIN");

  if (touchesSuperAdmin && !hasRole(actor, "SUPER_ADMIN")) {
    throw new AuthorizationError(
      "Only a Super Administrator can assign or revoke the SUPER_ADMIN role."
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.userRole.deleteMany({ where: { userId: target.id } });
    await tx.userRole.createMany({
      data: requestedRoles.map((r) => ({
        userId: target.id,
        roleId: r.id,
        assignedById: actor.userId,
      })),
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "ADMIN_USER_ROLES_UPDATED",
        entityType: "User",
        entityId: target.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        previousValue: target.rolesAssigned.map((ur) => ur.role.code),
        newValue: requestedRoles.map((r) => r.code),
      },
      tx
    );
  });
}

export async function setUserPermissionOverride(
  actor: AuthenticatedActor,
  input: {
    userId: string;
    permissionId: string;
    mode: "INHERIT" | "ALLOW" | "DENY";
    reason?: string;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "permissions:manage");

  const [target, perm] = await Promise.all([
    prisma.user.findUnique({ where: { id: input.userId }, select: { id: true } }),
    prisma.permission.findUnique({ where: { id: input.permissionId } }),
  ]);

  if (!target || !perm) {
    throw new DomainNotFoundError("User or permission not found.");
  }

  await prisma.$transaction(async (tx) => {
    if (input.mode === "INHERIT") {
      await tx.userPermissionOverride.deleteMany({
        where: { userId: target.id, permissionId: perm.id },
      });
    } else {
      await tx.userPermissionOverride.upsert({
        where: {
          userId_permissionId: { userId: target.id, permissionId: perm.id },
        },
        update: {
          granted: input.mode === "ALLOW",
          reason: input.reason || null,
          updatedById: actor.userId,
        },
        create: {
          userId: target.id,
          permissionId: perm.id,
          granted: input.mode === "ALLOW",
          reason: input.reason || null,
          updatedById: actor.userId,
        },
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "ADMIN_USER_PERMISSION_OVERRIDE_UPDATED",
        entityType: "UserPermissionOverride",
        entityId: `${target.id}:${perm.code}`,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        newValue: {
          userId: target.id,
          permissionCode: perm.code,
          mode: input.mode,
          reason: input.reason || null,
        },
      },
      tx
    );
  });
}

export async function listRolesAndPermissions(actor: AuthenticatedActor) {
  assertPermission(actor, "users:view");

  const [roles, permissions] = await Promise.all([
    prisma.role.findMany({
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
      include: {
        permissions: { select: { permissionId: true } },
        _count: { select: { users: true } },
      },
    }),
    prisma.permission.findMany({
      orderBy: [{ module: "asc" }, { code: "asc" }],
    }),
  ]);

  return { roles, permissions };
}

export async function createCustomRole(
  actor: AuthenticatedActor,
  input: {
    code: string;
    name: string;
    description?: string;
    permissionIds: string[];
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "permissions:manage");

  const existing = await prisma.role.findUnique({ where: { code: input.code } });
  if (existing) {
    throw new DomainConflictError("A role with this code already exists.");
  }

  return prisma.$transaction(async (tx) => {
    const role = await tx.role.create({
      data: {
        code: input.code,
        name: input.name,
        description: input.description || null,
        isSystem: false,
        isActive: true,
      },
    });

    if (input.permissionIds.length > 0) {
      await tx.rolePermission.createMany({
        data: input.permissionIds.map((permissionId) => ({
          roleId: role.id,
          permissionId,
        })),
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "ADMIN_ROLE_CREATED",
        entityType: "Role",
        entityId: role.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        newValue: { code: role.code, name: role.name, permissionCount: input.permissionIds.length },
      },
      tx
    );

    return role;
  });
}

export async function updateRolePermissions(
  actor: AuthenticatedActor,
  roleId: string,
  permissionIds: string[],
  meta: RequestMetadata
) {
  assertPermission(actor, "permissions:manage");

  const role = await prisma.role.findUnique({
    where: { id: roleId },
    include: { permissions: { select: { permissionId: true } } },
  });

  if (!role) {
    throw new DomainNotFoundError("Role not found.");
  }
  if (role.code === "SUPER_ADMIN" && !hasRole(actor, "SUPER_ADMIN")) {
    throw new AuthorizationError("Only a Super Administrator can edit SUPER_ADMIN permissions.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
    if (permissionIds.length > 0) {
      await tx.rolePermission.createMany({
        data: permissionIds.map((permissionId) => ({
          roleId: role.id,
          permissionId,
        })),
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "ADMIN_ROLE_PERMISSIONS_UPDATED",
        entityType: "Role",
        entityId: role.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        previousValue: { count: role.permissions.length },
        newValue: { roleCode: role.code, count: permissionIds.length },
      },
      tx
    );
  });
}

export async function listSystemConfigs(actor: AuthenticatedActor) {
  assertPermission(actor, "config:manage");
  return prisma.systemConfig.findMany({ orderBy: { key: "asc" } });
}

export async function updateSystemConfigValue(
  actor: AuthenticatedActor,
  key: string,
  value: string | number | boolean,
  meta: RequestMetadata
) {
  assertPermission(actor, "config:manage");

  const prev = await prisma.systemConfig.findUnique({ where: { key } });
  if (!prev) {
    throw new DomainNotFoundError("Configuration key not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.systemConfig.update({
      where: { key },
      data: { value, updatedById: actor.userId },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "ADMIN_CONFIG_UPDATED",
        entityType: "SystemConfig",
        entityId: key,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        previousValue: prev.value,
        newValue: value,
      },
      tx
    );
  });

  invalidateSecurityPolicyCache();
}

export async function listActivityLogs(
  actor: AuthenticatedActor,
  params: { action?: string; entityType?: string; userId?: string; limit?: number } = {}
) {
  assertPermission(actor, "audit:view");

  return prisma.activityLog.findMany({
    where: {
      ...(params.action ? { action: { contains: params.action } } : {}),
      ...(params.entityType ? { entityType: params.entityType } : {}),
      ...(params.userId ? { userId: params.userId } : {}),
    },
    take: Math.min(params.limit ?? 100, 250),
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        select: { id: true, loginId: true, fullName: true },
      },
    },
  });
}
