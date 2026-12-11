"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  adminResetPasswordAction,
  assignUserRolesAction,
  setUserPermissionOverrideAction,
  updateUserAction,
} from "@/modules/users/actions";

interface RoleOption {
  id: string;
  code: string;
  name: string;
}

interface PermissionItem {
  id: string;
  code: string;
  module: string;
}

export function UserDetailClient({
  user,
  allRoles,
  allPermissions,
  canManageUsers,
  canManagePermissions,
}: {
  user: {
    id: string;
    loginId: string;
    email: string;
    fullName: string;
    jobTitle: string | null;
    department: string | null;
    isActive: boolean;
    roleIds: string[];
    overrides: Array<{ permissionId: string; granted: boolean }>;
    tasks: Array<{
      id: string;
      referenceNo: string;
      title: string;
      status: string;
      priority: string;
      dueDate: string | null;
    }>;
  };
  allRoles: RoleOption[];
  allPermissions: PermissionItem[];
  canManageUsers: boolean;
  canManagePermissions: boolean;
}) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState(user.fullName);
  const [email, setEmail] = React.useState(user.email);
  const [jobTitle, setJobTitle] = React.useState(user.jobTitle ?? "");
  const [department, setDepartment] = React.useState(user.department ?? "");
  const [isActive, setIsActive] = React.useState(user.isActive);
  const [roleIds, setRoleIds] = React.useState<string[]>(user.roleIds);
  const [resetPassword, setResetPassword] = React.useState("");
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const overrideMap = React.useMemo(
    () => new Map(user.overrides.map((o) => [o.permissionId, o.granted])),
    [user.overrides]
  );

  async function handleSaveDetails(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await updateUserAction({
      userId: user.id,
      fullName,
      email,
      jobTitle,
      department,
      isActive,
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setFeedback({ type: "ok", text: "User details updated." });
    router.refresh();
  }

  async function handleSaveRoles() {
    setFeedback(null);
    const res = await assignUserRolesAction({ userId: user.id, roleIds });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setFeedback({ type: "ok", text: "Assigned roles updated." });
    router.refresh();
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await adminResetPasswordAction({
      userId: user.id,
      newPassword: resetPassword,
    });
    if (!res.ok) {
      const details = res.error.fieldErrors
        ? Object.values(res.error.fieldErrors).flat().join(" ")
        : "";
      setFeedback({ type: "err", text: details || res.error.message });
      return;
    }
    setResetPassword("");
    setFeedback({
      type: "ok",
      text: "Password reset complete. User sessions revoked and password change required on next login.",
    });
    router.refresh();
  }

  async function handleOverrideChange(
    permissionId: string,
    mode: "INHERIT" | "ALLOW" | "DENY"
  ) {
    setFeedback(null);
    const res = await setUserPermissionOverrideAction({
      userId: user.id,
      permissionId,
      mode,
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setFeedback({ type: "ok", text: "User permission override saved." });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <Link
            href="/admin/users"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Team Management
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">
            {user.fullName} <span className="font-mono text-base text-muted-foreground">({user.loginId})</span>
          </h1>
        </div>
        <Badge variant={user.isActive ? "success" : "destructive"}>
          {user.isActive ? "Active Account" : "Deactivated"}
        </Badge>
      </div>

      {feedback && (
        <div
          className={`rounded-md border p-3 text-sm ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile & Activation Status</CardTitle>
            <CardDescription>
              Deactivating an account immediately revokes all active sessions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveDetails} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">Full Name</label>
                <Input
                  disabled={!canManageUsers}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Email</label>
                <Input
                  type="email"
                  disabled={!canManageUsers}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Job Title</label>
                  <Input
                    disabled={!canManageUsers}
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Department</label>
                  <Input
                    disabled={!canManageUsers}
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 pt-1 text-sm">
                <input
                  type="checkbox"
                  disabled={!canManageUsers}
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Account Active
              </label>
              {canManageUsers && <Button type="submit">Save Account Changes</Button>}
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Assigned Roles</CardTitle>
              <CardDescription>Select one or more RBAC roles for this team member.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {allRoles.map((role) => {
                  const active = roleIds.includes(role.id);
                  return (
                    <button
                      key={role.id}
                      type="button"
                      disabled={!canManagePermissions}
                      onClick={() =>
                        setRoleIds((prev) =>
                          prev.includes(role.id)
                            ? prev.filter((id) => id !== role.id)
                            : [...prev, role.id]
                        )
                      }
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card hover:bg-accent"
                      }`}
                    >
                      {role.name}
                    </button>
                  );
                })}
              </div>
              {canManagePermissions && (
                <Button size="sm" onClick={handleSaveRoles}>
                  Update Assigned Roles
                </Button>
              )}
            </CardContent>
          </Card>

          {canManageUsers && (
            <Card>
              <CardHeader>
                <CardTitle>Administrator Password Reset</CardTitle>
                <CardDescription>
                  Sets a temporary password and forces password rotation on next sign-in.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleResetPassword} className="flex gap-2">
                  <Input
                    type="password"
                    required
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    placeholder="New temporary password (min 12 chars)"
                  />
                  <Button type="submit" variant="destructive">
                    Reset
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {canManagePermissions && (
        <Card>
          <CardHeader>
            <CardTitle>Individual Permission Overrides</CardTitle>
            <CardDescription>
              Override role defaults per capability. Explicit Deny always takes precedence.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {allPermissions.map((perm) => {
              const current = overrideMap.get(perm.id);
              const mode = current === undefined ? "INHERIT" : current ? "ALLOW" : "DENY";
              return (
                <div
                  key={perm.id}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs"
                >
                  <span className="font-mono">{perm.code}</span>
                  <select
                    value={mode}
                    onChange={(e) =>
                      handleOverrideChange(
                        perm.id,
                        e.target.value as "INHERIT" | "ALLOW" | "DENY"
                      )
                    }
                    className="rounded border border-input bg-background px-1.5 py-0.5 text-xs"
                  >
                    <option value="INHERIT">Inherit</option>
                    <option value="ALLOW">Allow</option>
                    <option value="DENY">Deny</option>
                  </select>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Assigned Tasks ({user.tasks.length})</CardTitle>
          <CardDescription>Recent task assignments linked to this user.</CardDescription>
        </CardHeader>
        <CardContent>
          {user.tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tasks assigned yet.</p>
          ) : (
            <div className="divide-y divide-border text-sm">
              {user.tasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2">
                  <div>
                    <span className="font-mono text-xs text-muted-foreground">
                      {t.referenceNo}
                    </span>{" "}
                    <span className="font-medium">{t.title}</span>
                  </div>
                  <Badge variant="outline">{t.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
