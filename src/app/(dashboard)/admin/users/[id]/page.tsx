import { notFound, redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import {
  getUserAdminDetail,
  listRolesAndPermissions,
} from "@/modules/users/service";
import { UserDetailClient } from "./user-detail-client";

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requireSession();
  if (!hasPermission(actor, "users:view")) {
    redirect("/");
  }

  const { id } = await params;

  try {
    const [detail, roleData] = await Promise.all([
      getUserAdminDetail(actor, id),
      listRolesAndPermissions(actor),
    ]);

    return (
      <UserDetailClient
        canManageUsers={hasPermission(actor, "users:manage")}
        canManagePermissions={hasPermission(actor, "permissions:manage")}
        allRoles={roleData.roles.map((r) => ({ id: r.id, code: r.code, name: r.name }))}
        allPermissions={roleData.permissions.map((p) => ({
          id: p.id,
          code: p.code,
          module: p.module,
        }))}
        user={{
          id: detail.id,
          loginId: detail.loginId,
          email: detail.email,
          fullName: detail.fullName,
          jobTitle: detail.jobTitle,
          department: detail.department,
          isActive: detail.isActive,
          roleIds: detail.rolesAssigned.map((r) => r.roleId),
          overrides: detail.permissionOverrides.map((o) => ({
            permissionId: o.permissionId,
            granted: o.granted,
          })),
          tasks: detail.taskAssignments.map((ta) => ({
            id: ta.task.id,
            referenceNo: ta.task.referenceNo,
            title: ta.task.title,
            status: ta.task.status,
            priority: ta.task.priority,
            dueDate: ta.task.dueDate ? ta.task.dueDate.toISOString() : null,
          })),
        }}
      />
    );
  } catch {
    notFound();
  }
}
