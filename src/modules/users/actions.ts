"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  clearSessionCookie,
  requireSession,
  setSessionCookie,
} from "@/lib/auth/session";
import {
  ActionResult,
  actionSuccess,
  mapErrorToActionResult,
} from "@/lib/actions/result";
import {
  adminResetPasswordSchema,
  assignUserRolesSchema,
  changeOwnPasswordSchema,
  createCustomRoleSchema,
  createUserSchema,
  updateRolePermissionsSchema,
  updateSystemConfigSchema,
  updateUserSchema,
  userPermissionOverrideSchema,
} from "@/modules/users/schemas";
import {
  adminResetUserPassword,
  assignUserRoles,
  changeOwnPassword,
  createCustomRole,
  createUserAccount,
  logoutActor,
  RequestMetadata,
  setUserPermissionOverride,
  updateRolePermissions,
  updateSystemConfigValue,
  updateUserAccount,
} from "@/modules/users/service";

async function getRequestMeta(): Promise<RequestMetadata> {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  const ipAddress = forwarded ? forwarded.split(",")[0]?.trim() : hdrs.get("x-real-ip");
  return {
    ipAddress: ipAddress ?? null,
    userAgent: hdrs.get("user-agent"),
  };
}

export async function logoutAction(): Promise<ActionResult<{ loggedOut: true }>> {
  try {
    const actor = await requireSession();
    const meta = await getRequestMeta();
    await logoutActor(actor, meta);
    await clearSessionCookie();
    return actionSuccess({ loggedOut: true });
  } catch (err) {
    await clearSessionCookie();
    return mapErrorToActionResult(err);
  }
}

export async function changeOwnPasswordAction(
  rawInput: unknown
): Promise<ActionResult<{ changed: true }>> {
  try {
    const actor = await requireSession();
    const parsed = changeOwnPasswordSchema.parse(rawInput);
    const meta = await getRequestMeta();
    const fresh = await changeOwnPassword(
      actor,
      parsed.currentPassword,
      parsed.newPassword,
      meta
    );
    await setSessionCookie(fresh.rawToken, fresh.expiresAt);
    revalidatePath("/profile");
    return actionSuccess({ changed: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function createUserAction(
  rawInput: unknown
): Promise<ActionResult<{ id: string; loginId: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createUserSchema.parse(rawInput);
    const meta = await getRequestMeta();
    const created = await createUserAccount(actor, parsed, meta);
    revalidatePath("/admin/users");
    return actionSuccess({ id: created.id, loginId: created.loginId });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function updateUserAction(
  rawInput: unknown
): Promise<ActionResult<{ updated: true }>> {
  try {
    const actor = await requireSession();
    const parsed = updateUserSchema.parse(rawInput);
    const meta = await getRequestMeta();
    await updateUserAccount(actor, parsed, meta);
    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${parsed.userId}`);
    return actionSuccess({ updated: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function adminResetPasswordAction(
  rawInput: unknown
): Promise<ActionResult<{ reset: true }>> {
  try {
    const actor = await requireSession();
    const parsed = adminResetPasswordSchema.parse(rawInput);
    const meta = await getRequestMeta();
    await adminResetUserPassword(actor, parsed.userId, parsed.newPassword, meta);
    revalidatePath(`/admin/users/${parsed.userId}`);
    return actionSuccess({ reset: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function assignUserRolesAction(
  rawInput: unknown
): Promise<ActionResult<{ updated: true }>> {
  try {
    const actor = await requireSession();
    const parsed = assignUserRolesSchema.parse(rawInput);
    const meta = await getRequestMeta();
    await assignUserRoles(actor, parsed.userId, parsed.roleIds, meta);
    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${parsed.userId}`);
    return actionSuccess({ updated: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function setUserPermissionOverrideAction(
  rawInput: unknown
): Promise<ActionResult<{ updated: true }>> {
  try {
    const actor = await requireSession();
    const parsed = userPermissionOverrideSchema.parse(rawInput);
    const meta = await getRequestMeta();
    await setUserPermissionOverride(actor, parsed, meta);
    revalidatePath(`/admin/users/${parsed.userId}`);
    return actionSuccess({ updated: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function createCustomRoleAction(
  rawInput: unknown
): Promise<ActionResult<{ id: string; code: string }>> {
  try {
    const actor = await requireSession();
    const parsed = createCustomRoleSchema.parse(rawInput);
    const meta = await getRequestMeta();
    const role = await createCustomRole(actor, parsed, meta);
    revalidatePath("/admin/roles");
    return actionSuccess({ id: role.id, code: role.code });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function updateRolePermissionsAction(
  rawInput: unknown
): Promise<ActionResult<{ updated: true }>> {
  try {
    const actor = await requireSession();
    const parsed = updateRolePermissionsSchema.parse(rawInput);
    const meta = await getRequestMeta();
    await updateRolePermissions(actor, parsed.roleId, parsed.permissionIds, meta);
    revalidatePath("/admin/roles");
    return actionSuccess({ updated: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}

export async function updateSystemConfigAction(
  rawInput: unknown
): Promise<ActionResult<{ updated: true }>> {
  try {
    const actor = await requireSession();
    const parsed = updateSystemConfigSchema.parse(rawInput);
    const meta = await getRequestMeta();
    await updateSystemConfigValue(actor, parsed.key, parsed.value, meta);
    revalidatePath("/admin/settings");
    return actionSuccess({ updated: true });
  } catch (err) {
    return mapErrorToActionResult(err);
  }
}
