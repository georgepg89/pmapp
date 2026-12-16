import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { prisma } from "@/lib/db/prisma";
import { listAuthorizedMilestones } from "@/modules/milestones/service";
import { listSurveys } from "@/modules/surveys/service";
import { listAuthorizedTasks } from "@/modules/tasks/service";
import { TimelineWorkspaceClient } from "./timeline-client";

function inferTaskProgress(
  status: string,
  latestProgressPercent: number | null | undefined
): number {
  if (status === "COMPLETED") return 100;
  if (latestProgressPercent != null) return Math.min(100, Math.max(0, latestProgressPercent));
  switch (status) {
    case "UNDER_REVIEW":
      return 85;
    case "AWAITING_RESPONSE":
      return 60;
    case "IN_PROGRESS":
    case "REOPENED":
      return 45;
    case "ASSIGNED":
      return 10;
    default:
      return 0;
  }
}

export default async function TimelinePage() {
  const actor = await requireSession();
  const canViewSurveys = hasPermission(actor, "survey:view");
  const canViewTasks = hasPermission(actor, "task:view");

  if (!canViewSurveys && !canViewTasks) {
    redirect("/");
  }

  const [milestones, tasks, surveys, teamMembers] = await Promise.all([
    canViewSurveys ? listAuthorizedMilestones(actor) : Promise.resolve([]),
    canViewTasks ? listAuthorizedTasks(actor) : Promise.resolve([]),
    canViewSurveys ? listSurveys(actor) : Promise.resolve([]),
    prisma.user.findMany({
      where: { isActive: true },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true, loginId: true },
    }),
  ]);

  return (
    <TimelineWorkspaceClient
      canManage={hasPermission(actor, "milestone:manage")}
      surveys={surveys.map((s) => ({
        id: s.id,
        referenceNo: s.referenceNo,
        title: s.title,
      }))}
      teamMembers={teamMembers}
      milestones={milestones.map((m) => ({
        id: m.id,
        surveyId: m.surveyId,
        surveyRef: m.survey.referenceNo,
        surveyTitle: m.survey.title,
        title: m.title,
        category: m.category,
        startDate: m.startDate.toISOString(),
        dueDate: m.dueDate.toISOString(),
        status: m.status,
        priority: m.priority,
        assignedToId: m.assignedToId,
        assignedToName: m.assignedTo?.fullName ?? null,
      }))}
      tasks={tasks.map((t) => {
        const latestUpdate = t.updates[0];
        return {
          id: t.id,
          referenceNo: t.referenceNo,
          title: t.title,
          surveyId: t.surveyId,
          surveyRef: t.survey?.referenceNo ?? null,
          surveyTitle: t.survey?.title ?? null,
          status: t.status,
          priority: t.priority,
          startDate: (t.startDate ?? t.createdAt).toISOString(),
          dueDate: (t.dueDate ?? t.createdAt).toISOString(),
          hasExplicitDueDate: Boolean(t.dueDate),
          progressPercent: inferTaskProgress(t.status, latestUpdate?.progressPercent),
          latestUpdateSummary: latestUpdate?.summary ?? null,
          assignees: t.assignments.map((a) => ({
            id: a.user.id,
            fullName: a.user.fullName,
            loginId: a.user.loginId,
          })),
        };
      })}
    />
  );
}
