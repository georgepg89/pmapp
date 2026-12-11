import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { listRolesAndPermissions } from "@/modules/users/service";
import { RolesMatrixClient } from "./roles-client";

export default async function AdminRolesPage() {
  const actor = await requireSession();
  if (!hasPermission(actor, "permissions:manage")) {
    redirect("/");
  }

  const { roles, permissions } = await listRolesAndPermissions(actor);

  return (
    <RolesMatrixClient
      roles={roles.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        userCount: r._count.users,
        permissionIds: r.permissions.map((p) => p.permissionId),
      }))}
      permissions={permissions.map((p) => ({
        id: p.id,
        code: p.code,
        module: p.module,
      }))}
    />
  );
}
