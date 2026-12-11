import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthorizationError } from "@/lib/authz/permissions";
import type { AuthenticatedActor } from "@/lib/auth/session";

const mockPrisma = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  },
  role: {
    findMany: vi.fn(),
  },
  session: {
    updateMany: vi.fn(),
    create: vi.fn(),
  },
  loginAttempt: {
    count: vi.fn(),
    create: vi.fn(),
  },
  activityLog: {
    create: vi.fn(),
  },
  systemConfig: {
    findMany: vi.fn(),
  },
  notificationPreference: {
    create: vi.fn(),
  },
  userRole: {
    createMany: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: mockPrisma,
}));

import {
  authenticateWithCredentials,
  createUserAccount,
  listActivityLogs,
  updateUserAccount,
} from "@/modules/users/service";

function makeActor(overrides: Partial<AuthenticatedActor> = {}): AuthenticatedActor {
  return {
    sessionId: "sess-1",
    userId: "actor-1",
    loginId: "EMP-100",
    email: "emp100@company.local",
    fullName: "Normal Member",
    jobTitle: "Member",
    department: "Ops",
    mustChangePassword: false,
    roles: ["SURVEY_MEMBER"],
    roleIds: ["r-member"],
    permissions: new Set(["survey:view", "task:view"]),
    ...overrides,
  };
}

describe("Phase 1 Security & RBAC Enforcement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.systemConfig.findMany.mockResolvedValue([]);
    mockPrisma.loginAttempt.count.mockResolvedValue(0);
    mockPrisma.loginAttempt.create.mockResolvedValue({});
    mockPrisma.activityLog.create.mockResolvedValue({});
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => unknown) =>
      cb(mockPrisma)
    );
  });

  it("denies normal user attempting to create an account or view audit logs", async () => {
    const normalUser = makeActor();

    await expect(
      createUserAccount(
        normalUser,
        {
          loginId: "EMP-999",
          email: "x@company.local",
          fullName: "Test",
          initialPassword: "ValidComplex#2026",
          roleIds: ["r-member"],
        },
        {}
      )
    ).rejects.toThrowError(AuthorizationError);

    await expect(listActivityLogs(normalUser)).rejects.toThrowError(
      AuthorizationError
    );
  });

  it("prevents non-SUPER_ADMIN from assigning SUPER_ADMIN role", async () => {
    const adminActor = makeActor({
      roles: ["ADMIN"],
      permissions: new Set(["users:manage", "users:view"]),
    });

    mockPrisma.role.findMany.mockResolvedValue([
      { id: "role-sa", code: "SUPER_ADMIN" },
    ]);

    await expect(
      createUserAccount(
        adminActor,
        {
          loginId: "EMP-888",
          email: "escalate@company.local",
          fullName: "Escalated User",
          initialPassword: "ValidComplex#2026",
          roleIds: ["role-sa"],
        },
        {}
      )
    ).rejects.toThrowError(AuthorizationError);
  });

  it("returns uniform error message for unknown and deactivated accounts without leaking status", async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    const unknownRes = await authenticateWithCredentials("NOPE-001", "Pass#12345678", {
      ipAddress: "127.0.0.1",
    });

    mockPrisma.user.findUnique.mockResolvedValue({
      id: "u-inactive",
      loginId: "EMP-INACTIVE",
      passwordHash: "$argon2id$v=19$m=65536,t=3,p=1$c29tZXNhbHRmb3JkdW1teQ$q2Q5iH5f7gM6V/3qX8r0l9N1J6uT4sY2aZ8xV0wK1yE",
      isActive: false,
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockedUntil: null,
    });
    const inactiveRes = await authenticateWithCredentials(
      "EMP-INACTIVE",
      "Pass#12345678",
      { ipAddress: "127.0.0.1" }
    );

    expect(unknownRes.ok).toBe(false);
    expect(inactiveRes.ok).toBe(false);
    if (!unknownRes.ok && !inactiveRes.ok) {
      expect(unknownRes.status).toBe(401);
      expect(inactiveRes.status).toBe(401);
      expect(unknownRes.message).toBe(inactiveRes.message);
    }
  });

  it("blocks locked accounts with 429 rate limit response", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      lockedUntil: new Date(Date.now() + 10 * 60 * 1000),
    });

    const res = await authenticateWithCredentials("EMP-LOCKED", "Pass#12345678", {
      ipAddress: "127.0.0.1",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(429);
    }
  });

  it("immediately revokes all sessions when an administrator deactivates a user", async () => {
    const adminActor = makeActor({
      userId: "admin-1",
      roles: ["ADMIN"],
      permissions: new Set(["users:manage", "users:view"]),
    });

    mockPrisma.user.findUnique.mockResolvedValue({
      id: "target-1",
      email: "target@company.local",
      fullName: "Target User",
      jobTitle: "Member",
      department: "Ops",
      isActive: true,
      rolesAssigned: [{ role: { code: "SURVEY_MEMBER" } }],
    });

    await updateUserAccount(
      adminActor,
      {
        userId: "target-1",
        email: "target@company.local",
        fullName: "Target User",
        jobTitle: "Member",
        department: "Ops",
        isActive: false,
      },
      {}
    );

    expect(mockPrisma.session.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "target-1", revokedAt: null },
      })
    );
  });
});
