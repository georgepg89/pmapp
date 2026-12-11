"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { updateSystemConfigAction } from "@/modules/users/actions";

interface ConfigRow {
  key: string;
  value: string;
  valueType: "number" | "string" | "boolean";
  description: string | null;
}

export function SettingsClient({ configs }: { configs: ConfigRow[] }) {
  const router = useRouter();
  const [values, setValues] = React.useState<Record<string, string>>(() =>
    Object.fromEntries(configs.map((c) => [c.key, c.value]))
  );
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function saveRow(row: ConfigRow) {
    setFeedback(null);
    const raw = values[row.key] ?? "";
    const parsedValue =
      row.valueType === "number"
        ? Number(raw)
        : row.valueType === "boolean"
          ? raw === "true"
          : raw;

    if (row.valueType === "number" && !Number.isFinite(parsedValue)) {
      setFeedback({ type: "err", text: `${row.key} requires a valid numeric value.` });
      return;
    }

    const res = await updateSystemConfigAction({ key: row.key, value: parsedValue });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }

    setFeedback({ type: "ok", text: `Updated ${row.key}.` });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">System Configuration</h1>
        <p className="text-sm text-muted-foreground">
          Manage session timeouts, lockout thresholds, default currency, and reminder policies.
        </p>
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

      <Card>
        <CardHeader>
          <CardTitle>Application Policies</CardTitle>
          <CardDescription>All changes are written to the append-only ActivityLog.</CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {configs.map((cfg) => (
            <div
              key={cfg.key}
              className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="font-mono text-sm font-medium">{cfg.key}</div>
                <div className="text-xs text-muted-foreground">{cfg.description}</div>
              </div>
              <div className="flex items-center gap-2 sm:w-64">
                <Input
                  value={values[cfg.key] ?? ""}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, [cfg.key]: e.target.value }))
                  }
                />
                <Button size="sm" onClick={() => saveRow(cfg)}>
                  Save
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
