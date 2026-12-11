import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { prisma } from "@/lib/db/prisma";
import { listAuthorizedMilestones } from "@/modules/milestones/service";
import { listSurveys } from "@/modules/surveys/service";
import { TimelineWorkspaceClient } from "./timeline-client";

export default async function TimelinePage() {
  const actor = await requireSession();
  if (!hasPermission(actor, "survey:view")) {
    redirect("/");
  }

  const [milestones, surveys, teamMembers] = await Promise.all([
    listAuthorizedMilestones(actor),
    listSurveys(actor),
    prisma.user.findMany({
      where: { isActive: true },
      orderBy: { fullName: "asc" },
      select: { id: true, fullName: true },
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
    />
  );
}
