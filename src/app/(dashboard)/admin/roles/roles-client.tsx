"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createCustomRoleAction,
  updateRolePermissionsAction,
} from "@/modules/users/actions";

interface RoleItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  userCount: number;
  permissionIds: string[];
}

interface PermItem {
  id: string;
  code: string;
  module: string;
}

export function RolesMatrixClient({
  roles,
  permissions,
}: {
  roles: RoleItem[];
  permissions: PermItem[];
}) {
  const router = useRouter();
  const [selectedRoleId, setSelectedRoleId] = React.useState(roles[0]?.id ?? "");
  const activeRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0];

  const [draftPermIds, setDraftPermIds] = React.useState<Set<string>>(
    () => new Set(activeRole?.permissionIds ?? [])
  );
  const [showNewRole, setShowNewRole] = React.useState(false);
  const [newCode, setNewCode] = React.useState("");
  const [newName, setNewName] = React.useState("");
  const [newDescription, setNewDescription] = React.useState("");
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (activeRole) {
      setDraftPermIds(new Set(activeRole.permissionIds));
    }
  }, [activeRole]);

  const grouped = React.useMemo(() => {
    const map = new Map<string, PermItem[]>();
    for (const p of permissions) {
      map.set(p.module, [...(map.get(p.module) ?? []), p]);
    }
    return Array.from(map.entries());
  }, [permissions]);

  function togglePerm(id: string) {
    setDraftPermIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSaveMatrix() {
    if (!activeRole) return;
    setSaving(true);
    setFeedback(null);
    const res = await updateRolePermissionsAction({
      roleId: activeRole.id,
      permissionIds: Array.from(draftPermIds),
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setFeedback({ type: "ok", text: `Saved permissions for ${activeRole.name}.` });
    router.refresh();
  }

  async function handleCreateRole(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await createCustomRoleAction({
      code: newCode,
      name: newName,
      description: newDescription,
      permissionIds: [],
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setShowNewRole(false);
    setNewCode("");
    setNewName("");
    setNewDescription("");
    setSelectedRoleId(res.data.id);
    setFeedback({ type: "ok", text: `Created custom role ${res.data.code}.` });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Roles & Permission Matrix</h1>
          <p className="text-sm text-muted-foreground">
            Configure role capabilities or define additional custom roles.
          </p>
        </div>
        <Button onClick={() => setShowNewRole((v) => !v)}>
          <Plus className="h-4 w-4" />
          {showNewRole ? "Cancel" : "Create Custom Role"}
        </Button>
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

      {showNewRole && (
        <Card>
          <CardHeader>
            <CardTitle>New Custom Role</CardTitle>
            <CardDescription>
              Custom roles can be assigned to team members immediately after creation.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateRole} className="grid gap-3 md:grid-cols-3">
              <Input
                required
                placeholder="CODE (e.g. REGIONAL_AUDITOR)"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
              />
              <Input
                required
                placeholder="Role Name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
              <Input
                placeholder="Description"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
              />
              <div className="md:col-span-3">
                <Button type="submit" disabled={saving}>
                  Create Role
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Roles</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRoleId(r.id)}
                className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition-colors ${
                  activeRole?.id === r.id
                    ? "border-primary bg-primary/10 font-medium text-primary"
                    : "border-transparent hover:bg-accent"
                }`}
              >
                <div>
                  <div>{r.name}</div>
                  <div className="font-mono text-[11px] text-muted-foreground">{r.code}</div>
                </div>
                <Badge variant="outline">{r.userCount}</Badge>
              </button>
            ))}
          </CardContent>
        </Card>

        {activeRole && (
          <Card>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>{activeRole.name}</CardTitle>
                <CardDescription>{activeRole.description ?? activeRole.code}</CardDescription>
              </div>
              <Button onClick={handleSaveMatrix} disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Permissions"}
              </Button>
            </CardHeader>
            <CardContent className="space-y-5">
              {grouped.map(([moduleName, perms]) => (
                <div key={moduleName} className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {moduleName}
                  </h4>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {perms.map((p) => (
                      <label
                        key={p.id}
                        className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-xs hover:bg-accent"
                      >
                        <input
                          type="checkbox"
                          checked={draftPermIds.has(p.id)}
                          onChange={() => togglePerm(p.id)}
                        />
                        <span className="font-mono">{p.code}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
