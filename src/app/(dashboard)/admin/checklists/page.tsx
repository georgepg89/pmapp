import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { listChecklistTemplates } from "@/modules/checklists/service";
import { ChecklistsAdminClient } from "./checklists-admin-client";

export default async function AdminChecklistsPage() {
  const actor = await requireSession();
  if (!hasPermission(actor, "checklist_template:manage")) {
    redirect("/");
  }

  const templates = await listChecklistTemplates(actor);

  return (
    <ChecklistsAdminClient
      templates={templates.map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        category: t.category,
        version: t.version,
        items: t.items.map((i) => ({
          id: i.id,
          name: i.name,
          category: i.category,
          responseType: i.responseType,
          isMandatory: i.isMandatory,
        })),
      }))}
    />
  );
}
