import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { listSystemConfigs } from "@/modules/users/service";
import { SettingsClient } from "./settings-client";

export default async function AdminSettingsPage() {
  const actor = await requireSession();
  if (!hasPermission(actor, "config:manage")) {
    redirect("/");
  }

  const rows = await listSystemConfigs(actor);

  return (
    <SettingsClient
      configs={rows.map((r) => ({
        key: r.key,
        value: String(r.value),
        valueType:
          typeof r.value === "number"
            ? "number"
            : typeof r.value === "boolean"
              ? "boolean"
              : "string",
        description: r.description,
      }))}
    />
  );
}
