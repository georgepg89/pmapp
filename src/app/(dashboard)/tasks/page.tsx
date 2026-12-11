import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { prisma } from "@/lib/db/prisma";
import { listSurveys } from "@/modules/surveys/service";
import { listAuthorizedTasks } from "@/modules/tasks/service";
import { TasksListClient } from "./tasks-list-client";

export default async function TasksPage() {
  const actor = await requireSession();
  if (!hasPermission(actor, "task:view")) {
    redirect("/");
  }

  const [tasks, surveys, teamMembers] = await Promise.all([
    listAuthorizedTasks(actor),
    hasPermission(actor, "survey:view") ? listSurveys(actor) : Promise.resolve([]),
    prisma.user.findMany({
      where: { isActive: true },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true, loginId: true },
    }),
  ]);

  return (
    <TasksListClient
      permissions={Array.from(actor.permissions)}
      teamMembers={teamMembers}
      surveys={surveys.map((s) => ({
        id: s.id,
        referenceNo: s.referenceNo,
        title: s.title,
      }))}
      tasks={tasks.map((t) => ({
        id: t.id,
        referenceNo: t.referenceNo,
        title: t.title,
        surveyRef: t.survey?.referenceNo ?? null,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate ? t.dueDate.toISOString() : null,
        confidentiality: t.confidentiality,
        assignees: t.assignments.map((a) => a.user.fullName),
      }))}
    />
  );
}
