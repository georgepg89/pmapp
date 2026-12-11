import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { listRolesAndPermissions, listUsers } from "@/modules/users/service";
import { UsersManagementClient } from "./users-client";

export default async function AdminUsersPage() {
  const actor = await requireSession();
  if (!hasPermission(actor, "users:view")) {
    redirect("/");
  }

  const [users, roleData] = await Promise.all([
    listUsers(actor),
    listRolesAndPermissions(actor),
  ]);

  return (
    <UsersManagementClient
      canManageUsers={hasPermission(actor, "users:manage")}
      roles={roleData.roles.map((r) => ({ id: r.id, code: r.code, name: r.name }))}
      users={users.map((u) => ({
        id: u.id,
        loginId: u.loginId,
        email: u.email,
        fullName: u.fullName,
        jobTitle: u.jobTitle,
        department: u.department,
        isActive: u.isActive,
        mustChangePassword: u.mustChangePassword,
        lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
        roles: u.rolesAssigned.map((ur) => ur.role),
        taskCount: u._count.taskAssignments,
        surveyCount: u._count.surveyAssignments,
      }))}
    />
  );
}
