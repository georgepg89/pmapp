import { describe, expect, it } from "vitest";
import {
  assertPermission,
  AuthorizationError,
  buildSurveyScopeWhere,
  buildTaskScopeWhere,
  resolveEffectivePermissions,
} from "@/lib/authz/permissions";
import type { AuthenticatedActor } from "@/lib/auth/session";

function makeActor(overrides: Partial<AuthenticatedActor> = {}): AuthenticatedActor {
  return {
    sessionId: "sess-1",
    userId: "user-1",
    loginId: "EMP-001",
    email: "emp1@company.local",
    fullName: "Survey Member",
    jobTitle: "Surveyor",
    department: "Field Ops",
    mustChangePassword: false,
    roles: ["SURVEY_MEMBER"],
    roleIds: ["role-survey"],
    permissions: new Set(["survey:view", "task:view"]),
    ...overrides,
  };
}

describe("RBAC permission resolution & query scoping", () => {
  it("applies explicit user DENY overrides over role permissions", () => {
    const effective = resolveEffectivePermissions(
      ["survey:view", "survey:edit", "cost:view"],
      [
        { code: "cost:view", granted: false },
        { code: "survey:export", granted: true },
      ]
    );

    expect(effective.has("survey:view")).toBe(true);
    expect(effective.has("survey:export")).toBe(true);
    expect(effective.has("cost:view")).toBe(false);
  });

  it("throws AuthorizationError when permission is missing", () => {
    const member = makeActor();
    expect(() => assertPermission(member, "users:manage")).toThrowError(
      AuthorizationError
    );
  });

  it("scopes survey queries for SURVEY_MEMBER to non-confidential owned/assigned records", () => {
    const member = makeActor();
    const where = buildSurveyScopeWhere(member, ["granted-survey-1"]);

    expect(where.deletedAt).toBeNull();
    expect(Array.isArray(where.AND)).toBe(true);
    const serialized = JSON.stringify(where);
    expect(serialized).toContain("granted-survey-1");
    expect(serialized).toContain('"GENERAL","INTERNAL"');
  });

  it("does not restrict SUPER_ADMIN survey queries beyond soft-delete filter", () => {
    const superAdmin = makeActor({
      roles: ["SUPER_ADMIN"],
      permissions: new Set(["survey:view", "users:manage"]),
    });
    expect(buildSurveyScopeWhere(superAdmin)).toEqual({ deletedAt: null });
    expect(buildTaskScopeWhere(superAdmin)).toEqual({ archivedAt: null });
  });

  it("allows all team members to view non-confidential team tasks while restricting confidential tasks", () => {
    const member = makeActor({
      roles: ["RCA"],
      permissions: new Set(["task:view"]),
    });
    const where = buildTaskScopeWhere(member, ["granted-task-1"]);

    expect(where.archivedAt).toBeNull();
    const serialized = JSON.stringify(where);
    expect(serialized).toContain('"GENERAL","INTERNAL"');
    expect(serialized).toContain("granted-task-1");
    expect(serialized).not.toContain('"CONFIDENTIAL"');
  });
});
