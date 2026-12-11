"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { changeOwnPasswordAction } from "@/modules/users/actions";

export function ChangePasswordForm() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [status, setStatus] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setSaving(true);

    const res = await changeOwnPasswordAction({
      currentPassword,
      newPassword,
      confirmPassword,
    });

    setSaving(false);
    if (!res.ok) {
      const details = res.error.fieldErrors
        ? Object.values(res.error.fieldErrors).flat().join(" ")
        : "";
      setStatus({
        type: "err",
        text: details || res.error.message,
      });
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setStatus({
      type: "ok",
      text: "Password updated successfully. All prior sessions have been revoked.",
    });
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
      {status && (
        <div
          className={`rounded-md border p-3 text-sm ${
            status.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {status.text}
        </div>
      )}

      <div className="space-y-1.5">
        <label className="text-sm font-medium" htmlFor="currentPassword">
          Current Password
        </label>
        <Input
          id="currentPassword"
          type="password"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium" htmlFor="newPassword">
          New Password
        </label>
        <Input
          id="newPassword"
          type="password"
          required
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          Minimum 12 characters with uppercase, lowercase, number, and symbol.
        </p>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium" htmlFor="confirmPassword">
          Confirm New Password
        </label>
        <Input
          id="confirmPassword"
          type="password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />
      </div>

      <Button type="submit" disabled={saving}>
        {saving ? "Updating..." : "Update Password"}
      </Button>
    </form>
  );
}
