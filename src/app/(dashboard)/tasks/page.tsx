import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission, hasRole } from "@/lib/authz/permissions";
import { prisma } from "@/lib/db/prisma";
import { listSurveys } from "@/modules/surveys/service";
import { canActorDeleteTask, listAuthorizedTasks } from "@/modules/tasks/service";
import { TasksListClient, type TaskViewTab } from "./tasks-list-client";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const actor = await requireSession();
  if (!hasPermission(actor, "task:view")) {
    redirect("/");
  }

  const sp = await searchParams;
  const requestedView = sp.view;

  const [tasks, surveys, teamMembers] = await Promise.all([
    listAuthorizedTasks(actor),
    hasPermission(actor, "survey:view") ? listSurveys(actor) : Promise.resolve([]),
    prisma.user.findMany({
      where: { isActive: true },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true, loginId: true },
    }),
  ]);

  const isGlobalManager =
    hasRole(actor, "SUPER_ADMIN") ||
    hasRole(actor, "ADMIN") ||
    hasRole(actor, "ICC") ||
    hasRole(actor, "ICCA");

  let initialView: TaskViewTab = isGlobalManager ? "all" : "mine";
  if (requestedView === "mine" || requestedView === "created" || requestedView === "all") {
    initialView = requestedView;
  }

  return (
    <TasksListClient
      currentUserId={actor.userId}
      currentUserName={actor.fullName}
      initialView={initialView}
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
        createdById: t.createdById,
        createdByName: t.createdBy.fullName,
        assigneeIds: t.assignments.map((a) => a.user.id),
        assignees: t.assignments.map((a) => a.user.fullName),
        latestProgress:
          t.status === "COMPLETED" ? 100 : (t.updates[0]?.progressPercent ?? null),
        latestUpdateSummary: t.updates[0]?.summary ?? null,
        canDelete: canActorDeleteTask(actor, t),
      }))}
    />
  );
}
