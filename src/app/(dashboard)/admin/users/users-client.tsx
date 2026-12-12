"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatRoleLabel } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createUserAction } from "@/modules/users/actions";

interface RoleSummary {
  id: string;
  code: string;
  name: string;
}

interface UserRow {
  id: string;
  loginId: string;
  email: string;
  fullName: string;
  jobTitle: string | null;
  department: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  roles: RoleSummary[];
  taskCount: number;
  surveyCount: number;
}

export function UsersManagementClient({
  users,
  roles,
  canManageUsers,
}: {
  users: UserRow[];
  roles: RoleSummary[];
  canManageUsers: boolean;
}) {
  const router = useRouter();
  const [filter, setFilter] = React.useState("");
  const [showCreate, setShowCreate] = React.useState(false);
  const [loginId, setLoginId] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [jobTitle, setJobTitle] = React.useState("");
  const [department, setDepartment] = React.useState("");
  const [initialPassword, setInitialPassword] = React.useState("");
  const [selectedRoleIds, setSelectedRoleIds] = React.useState<string[]>([]);
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [saving, setSaving] = React.useState(false);

  const filtered = users.filter((u) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (
      u.loginId.toLowerCase().includes(q) ||
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.department ?? "").toLowerCase().includes(q)
    );
  });

  function toggleRole(roleId: string) {
    setSelectedRoleIds((prev) =>
      prev.includes(roleId) ? prev.filter((id) => id !== roleId) : [...prev, roleId]
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);

    const res = await createUserAction({
      loginId,
      email,
      fullName,
      jobTitle,
      department,
      initialPassword,
      roleIds: selectedRoleIds,
    });

    setSaving(false);
    if (!res.ok) {
      const details = res.error.fieldErrors
        ? Object.values(res.error.fieldErrors).flat().join(" ")
        : "";
      setFeedback({ type: "err", text: details || res.error.message });
      return;
    }

    setFeedback({
      type: "ok",
      text: `Created team account ${res.data.loginId}. User must change password on first login.`,
    });
    setLoginId("");
    setEmail("");
    setFullName("");
    setJobTitle("");
    setDepartment("");
    setInitialPassword("");
    setSelectedRoleIds([]);
    setShowCreate(false);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Team Management</h1>
          <p className="text-sm text-muted-foreground">
            Provision internal accounts, assign roles, and review user task assignments.
          </p>
        </div>
        {canManageUsers && (
          <Button onClick={() => setShowCreate((v) => !v)}>
            <UserPlus className="h-4 w-4" />
            {showCreate ? "Cancel" : "Create Team Member"}
          </Button>
        )}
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

      {showCreate && canManageUsers && (
        <Card>
          <CardHeader>
            <CardTitle>Create Internal Team Account</CardTitle>
            <CardDescription>
              No public self-registration is allowed. Assign an initial temporary password.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">User ID *</label>
                <Input
                  required
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="EMP-1001"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Full Name *</label>
                <Input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Doe"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Work Email *</label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jane.doe@company.com"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Initial Temporary Password *</label>
                <Input
                  type="password"
                  required
                  value={initialPassword}
                  onChange={(e) => setInitialPassword(e.target.value)}
                  placeholder="Min 12 chars, mixed case + digit + symbol"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Job Title</label>
                <Input
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Senior Site Engineer"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Department</label>
                <Input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Site Operations"
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <label className="text-sm font-medium">Assign Roles *</label>
                <div className="flex flex-wrap gap-2">
                  {roles.map((role) => {
                    const checked = selectedRoleIds.includes(role.id);
                    return (
                      <button
                        type="button"
                        key={role.id}
                        onClick={() => toggleRole(role.id)}
                        className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                          checked
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:bg-accent"
                        }`}
                      >
                        {role.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="md:col-span-2">
                <Button type="submit" disabled={saving}>
                  {saving ? "Creating..." : "Create Account"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Team Directory ({filtered.length})</CardTitle>
            <CardDescription>Click any team member to manage details, roles, or tasks.</CardDescription>
          </div>
          <Input
            className="sm:w-72"
            placeholder="Filter by User ID, name, or department..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                <th className="py-2.5 pr-4">User ID</th>
                <th className="py-2.5 pr-4">Name & Email</th>
                <th className="py-2.5 pr-4">Department</th>
                <th className="py-2.5 pr-4">Roles</th>
                <th className="py-2.5 pr-4">Assignments</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-muted/40">
                  <td className="py-3 pr-4 font-mono text-xs font-medium">{u.loginId}</td>
                  <td className="py-3 pr-4">
                    <div className="font-medium">{u.fullName}</div>
                    <div className="text-xs text-muted-foreground">{u.email}</div>
                  </td>
                  <td className="py-3 pr-4 text-xs text-muted-foreground">
                    {u.department ?? "—"}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex flex-wrap gap-1">
                      {u.roles.map((r) => (
                        <Badge key={r.id} variant="secondary">
                          {formatRoleLabel(r.code)}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-xs text-muted-foreground">
                    {u.surveyCount} surveys • {u.taskCount} tasks
                  </td>
                  <td className="py-3 pr-4">
                    <Badge variant={u.isActive ? "success" : "destructive"}>
                      {u.isActive ? "Active" : "Deactivated"}
                    </Badge>
                  </td>
                  <td className="py-3 text-right">
                    <Link
                      href={`/admin/users/${u.id}`}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Open Profile →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
