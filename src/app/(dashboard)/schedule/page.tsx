import { requireSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authz/permissions";
import { prisma } from "@/lib/db/prisma";
import {
  canActorCompleteSchedule,
  canActorDeleteSchedule,
  isAdminOnlyAccount,
  listTeamScheduleEntries,
} from "@/modules/schedule/service";
import { listSurveys } from "@/modules/surveys/service";
import { listAuthorizedTasks } from "@/modules/tasks/service";
import { ScheduleClient } from "./schedule-client";

export default async function SchedulePage() {
  const actor = await requireSession();

  const [entries, teamMembers, venues, tasks] = await Promise.all([
    listTeamScheduleEntries(),
    prisma.user.findMany({
      where: { isActive: true },
      orderBy: { fullName: "asc" },
      select: {
        id: true,
        fullName: true,
        loginId: true,
        rolesAssigned: { include: { role: { select: { code: true, name: true } } } },
      },
    }),
    hasPermission(actor, "survey:view") ? listSurveys(actor) : Promise.resolve([]),
    hasPermission(actor, "task:view") ? listAuthorizedTasks(actor) : Promise.resolve([]),
  ]);

  return (
    <ScheduleClient
      currentUserId={actor.userId}
      currentUserName={actor.fullName}
      teamMembers={teamMembers
        .filter((m) => !isAdminOnlyAccount(m))
        .map((m) => ({
          id: m.id,
          fullName: m.fullName,
          loginId: m.loginId,
          roleLabel: m.rolesAssigned.map((r) => r.role.name).join(", "),
        }))}
      venues={venues.map((v) => ({
        id: v.id,
        referenceNo: v.referenceNo,
        title: v.title,
      }))}
      tasks={tasks
        .filter((t) => t.dueDate !== null || t.startDate !== null)
        .map((t) => ({
          id: t.id,
          referenceNo: t.referenceNo,
          title: t.title,
          status: t.status,
          priority: t.priority,
          dueDate: t.dueDate ? t.dueDate.toISOString() : null,
          startDate: t.startDate ? t.startDate.toISOString() : null,
          assigneeIds: t.assignments.map((a) => a.user.id),
          assignees: t.assignments.map((a) => a.user.fullName),
        }))}
      entries={entries.map((e) => ({
        id: e.id,
        title: e.title,
        entryType: e.entryType,
        location: e.location,
        startAt: e.startAt.toISOString(),
        endAt: e.endAt ? e.endAt.toISOString() : null,
        notes: e.notes,
        survey: e.survey
          ? {
              id: e.survey.id,
              referenceNo: e.survey.referenceNo,
              title: e.survey.title,
            }
          : null,
        createdById: e.createdById,
        createdByName: e.createdBy.fullName,
        completedAt: e.completedAt ? e.completedAt.toISOString() : null,
        completedByName: e.completedBy?.fullName ?? null,
        followUpNotes: e.followUpNotes,
        canComplete: canActorCompleteSchedule(actor, {
          createdById: e.createdById,
          participantUserIds: e.participants.map((p) => p.userId),
        }),
        canDelete: canActorDeleteSchedule(actor, { createdById: e.createdById }),
        participants: e.participants
          .filter((p) => !isAdminOnlyAccount(p.user))
          .map((p) => ({
            id: p.id,
            userId: p.userId,
            fullName: p.user.fullName,
            responseStatus: p.responseStatus,
            responseNote: p.responseNote,
            respondedAt: p.respondedAt ? p.respondedAt.toISOString() : null,
          })),
        comments: e.comments.map((c) => ({
          id: c.id,
          authorId: c.authorId,
          authorName: c.author.fullName,
          body: c.body,
          createdAt: c.createdAt.toISOString(),
        })),
      }))}
    />
  );
}
